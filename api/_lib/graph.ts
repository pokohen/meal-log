import { Annotation, Command, END, interrupt, Send, START, StateGraph, type LangGraphRunnableConfig } from "@langchain/langgraph";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { generateText, Output } from "ai";
import { z } from "zod";
import type { Food, MealItem, Nutrients, ParseAnswer, ParseQuestion, ParseResult, StreamEvent } from "../../src/lib/types.js";
import { buildFallbackSplitItem, mentionsBrand, recoverBrand } from "./brand.js";
import { lookupFoodOnWeb } from "./claude.js";
import { sql } from "./db.js";
import { foodEmbedding, foodQueryEmbedding } from "./embedding.js";
import { referencePrompt, type FoodReference } from "./food-references.js";
import { hasExplicitQuantity, inputAmount, sameUnit, topicParticle } from "./quantity.js";
import { NutrientsSchema } from "./schemas.js";
import { restoreSplitName } from "./split-guard.js";

const MODEL = process.env.PARSE_MODEL || "openai/gpt-oss-120b";

const REFERENCE_MIN = 0.45;

const SplitItemSchema = z.object({
  input: z.string().describe("이 항목에 해당하는 원문"),
  name: z.string().trim().min(1),
  brand: z.string().trim().min(1).nullable(),
  quantity: z.number(),
  explicitGrams: z.number().nullable(),
});

const EstimateSchema = z.object({
  unit: z.string().trim().min(1),
  gramsPerUnit: z.number().positive(),
  per100g: NutrientsSchema,
  referenceNames: z.array(z.string()),
});

type SplitItem = z.infer<typeof SplitItemSchema>;
type ResolvedItem = Omit<z.infer<typeof EstimateSchema>, "referenceNames"> & {
  name: string;
  brand: string | null;
  source: MealItem["source"];
  sourceUrl?: string;
  references?: MealItem["references"];
  candidates?: MealItem["candidates"];
};

type FoodRow = {
  id: number;
  name: string;
  brand: string | null;
  unit: string;
  grams_per_unit: string;
  kcal: string;
  carbs: string;
  protein: string;
  fat: string;
  sodium: string;
  source: "web" | "ai";
  source_url: string | null;
};

const State = Annotation.Root({
  text: Annotation<string>(),
  foods: Annotation<Food[]>(),
  parsed: Annotation<SplitItem[]>(),
  resolved: Annotation<(ResolvedItem | null)[]>(),
  lookups: Annotation<Record<number, ResolvedItem>>({
    reducer: (a, b) => ({ ...a, ...b }),
    default: () => ({}),
  }),
  unresolvedIdx: Annotation<number[]>(),
  answeredIdx: Annotation<number[]>(),
  quantities: Annotation<Partial<Record<number, number>>>(),
  items: Annotation<MealItem[]>(),
});

function displayName({ name, brand }: { name: string; brand: string | null }) {
  return brand ? `${brand} ${name}` : name;
}

const ordinals = ["첫", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];

function questionSubject(parsed: SplitItem[], index: number) {
  const { name } = parsed[index];
  const matches = parsed.flatMap((item, i) => item.name === name ? [i] : []);
  const occurrence = matches.indexOf(index);
  const ordinal = matches.length > 1 ? `${ordinals[occurrence] ?? occurrence + 1} 번째 ` : "";
  return `${ordinal}'${name}'${topicParticle(name)}`;
}

type Progress = Omit<Extract<StreamEvent, { type: "progress" }>, "type">;

function writeProgress(config: LangGraphRunnableConfig, progress: Progress) {
  config.writer?.(progress);
}

async function split({ text, foods }: typeof State.State, config: LangGraphRunnableConfig) {
  writeProgress(config, { step: "split", label: "음식을 나누는 중" });
  const dictionary = foods.map(({ name, aliases }) => ({ name, aliases }));
  const prompt = `사용자가 먹은 음식을 '이름+수량' 형태로 짧게 적었다. 각 항목을 입력 순서대로 분리하라.

규칙:
- 공백, 쉼표, 줄바꿈으로 항목이 나뉜다. 붙여 쓴 경우(예: "밥1김치조금")도 나눈다.
- input에는 해당 항목에 해당하는 원문 부분만 넣는다. 다른 항목이나 입력 줄 전체를 넣지 않는다.
- 브랜드나 가게가 원문에 있으면 brand로 분리한다. 예: "한솥 치킨마요" → brand "한솥", name "치킨마요". 없으면 brand는 null이다.
- 숫자 뒤에 g/ml가 붙으면(예: "밥200g") 그 값을 explicitGrams에 넣고 quantity는 1로 둔다. 직접 적은 중량이 없으면 explicitGrams는 null이다.
- 이름 뒤 숫자(단위 없음)는 수량이다. "두 개"처럼 한글로 적은 수량도 숫자로 변환한다.
- "반"은 0.5, "조금"은 0.3, 수량이 없으면 1.
- 브랜드와 수량을 제외한 음식 이름 전체가 사전의 음식 이름이나 별칭과 정확히 일치할 때만 사전의 name을 그대로 쓴다.
- "김치제육치즈밥"은 사전의 "밥"과 다른 음식이므로 name "김치제육치즈밥" 그대로 둔다.
- 음식이 아닌 내용은 무시한다.

내 사전: ${JSON.stringify(dictionary)}
입력: ${text}`;
  const generateSplit = (prompt: string) => generateText({
    model: MODEL,
    temperature: 0,
    output: Output.object({ schema: z.object({ items: z.array(SplitItemSchema) }) }),
    prompt,
  });
  let { output } = await generateSplit(prompt);
  if (output.items.length === 0 && text.trim() !== "") {
    console.warn("Split returned no items", { attempt: 1 });
    ({ output } = await generateSplit(`${prompt}\n이 입력은 사용자가 먹은 음식이다. 반드시 한 개 이상의 항목을 반환하라.`));
  }

  const useFallback = output.items.length === 0 && text.trim() !== "";
  if (useFallback) console.warn("Split returned no items", { attempt: 2 });

  const parsed = output.items.map((item) => {
    const name = restoreSplitName(item, dictionary);
    return { ...item, name, brand: item.brand ?? recoverBrand(item.input, name, []) };
  });
  if (!useFallback && !parsed.some(({ brand }) => brand === null)) return { parsed };

  const rows = await sql`
    select distinct brand from food_items where brand is not null order by brand
  ` as { brand: string }[];
  const knownBrands = rows.map(({ brand }) => brand);
  if (useFallback) return { parsed: [buildFallbackSplitItem(text, knownBrands)] };
  return {
    parsed: parsed.map((item) => item.brand === null
      ? { ...item, brand: recoverBrand(item.input, item.name, knownBrands) }
      : item),
  };
}

function normalizeUnit(unit: string) {
  return unit.trim().replace(/^\d+(?:\.\d+)?\s*/, "");
}

function fromRow(row: FoodRow, source: ResolvedItem["source"] = "db"): ResolvedItem {
  const per100g: Nutrients = {
    kcal: Number(row.kcal),
    carbs: Number(row.carbs),
    protein: Number(row.protein),
    fat: Number(row.fat),
    sodium: Number(row.sodium),
  };
  return {
    name: row.name,
    brand: row.brand,
    unit: normalizeUnit(row.unit),
    gramsPerUnit: Number(row.grams_per_unit),
    per100g,
    source,
    sourceUrl: row.source_url ?? undefined,
  };
}

function matchByBrand(item: SplitItem, strong: FoodRow[]): ResolvedItem | null {
  const normalizeBrand = (brand: string | null) => brand?.trim().toLowerCase() ?? null;
  const explicitBrand = normalizeBrand(item.brand);
  if (explicitBrand !== null) {
    const best = strong.find(({ brand }) => normalizeBrand(brand) === explicitBrand);
    if (best) return fromRow(best);
  } else {
    const mentioned = strong.filter(({ brand }) =>
      brand !== null && mentionsBrand(item.input, item.name, brand),
    );
    const mentionedBrands = new Set(mentioned.map(({ brand }) => normalizeBrand(brand)));
    if (mentionedBrands.size === 1) return fromRow(mentioned[0]);

    const generic = strong.find(({ brand }) => brand === null);
    if (strong.some(({ brand }) => brand !== null)) {
      return {
        ...fromRow(generic ?? strong[0]),
        candidates: strong.map(({ id, name, brand }) => ({ id, name, brand })),
      };
    }
    if (generic) return fromRow(generic);
  }

  return null;
}

async function nearestFoods(item: SplitItem) {
  const vector = await foodQueryEmbedding(item.name, item.brand);
  if (!vector) return [];
  const rows = await sql`
    select id, name, brand, unit, grams_per_unit, kcal, carbs, protein, fat, sodium, source, source_url,
           embedding <=> ${vector}::vector as distance
    from food_items
    where embedding is not null
    order by distance
    limit 3
  ` as (FoodRow & { distance: number })[];
  return rows.map(({ distance, ...row }) => ({ ...row, score: 1 - distance }));
}

async function searchFoods(item: SplitItem) {
  const rows = await sql`
    select *, similarity(lower(name), lower(${item.name})) as score
    from food_items
    where similarity(lower(name), lower(${item.name})) >= 0.45
    order by score desc, id
    limit 5
  ` as (FoodRow & { score: number })[];

  return matchByBrand(item, rows.filter(({ score }) => score >= 0.75));
}

async function resolve({ parsed, foods }: typeof State.State, config: LangGraphRunnableConfig) {
  writeProgress(config, { step: "resolve", label: "내 사전·저장된 음식에서 찾는 중" });
  const dictionary = new Map<string, Food>();
  for (const food of foods) {
    for (const name of [food.name, ...food.aliases]) dictionary.set(name, food);
  }

  const resolved: (ResolvedItem | null)[] = [];
  const unresolvedIdx: number[] = [];
  for (const [index, item] of parsed.entries()) {
    const food = dictionary.get(displayName(item)) ?? dictionary.get(item.name);
    const match: ResolvedItem | null = food ? {
      name: food.name,
      brand: null,
      unit: food.unit,
      gramsPerUnit: food.grams_per_unit,
      per100g: food.per100g,
      source: "dict",
    } : await searchFoods(item);
    resolved.push(match);
    if (!match) unresolvedIdx.push(index);
  }
  return { resolved, unresolvedIdx, answeredIdx: [] };
}

function nextAmbiguous({ resolved, answeredIdx }: typeof State.State) {
  return resolved.findIndex((food, index) => food?.candidates?.length && !answeredIdx.includes(index));
}

function afterResolution(state: typeof State.State) {
  if (nextAmbiguous(state) !== -1) return "askBrand";
  if (state.unresolvedIdx.length) {
    return state.unresolvedIdx.map((index) => new Send("lookupOne", { index, item: state.parsed[index] }));
  }
  return afterQuantity(state);
}

async function findAnsweredFood(
  item: SplitItem,
  candidates: NonNullable<ResolvedItem["candidates"]>,
  answer: Exclude<ParseAnswer, { type: "quantity" }>,
) {
  if (answer.type === "brand") {
    const rows = await sql`
      select * from food_items
      where lower(name) = lower(${item.name}) and lower(brand) = lower(${item.brand})
    ` as FoodRow[];
    return rows[0];
  }

  const candidate = candidates.find(({ id, brand }) =>
    answer.type === "candidate" ? id === answer.id : brand === null,
  );
  if (!candidate) {
    if (answer.type === "candidate") throw new Error("Invalid food candidate");
    return undefined;
  }
  const rows = await sql`select * from food_items where id = ${candidate.id}` as FoodRow[];
  if (!rows[0] && answer.type === "candidate") throw new Error("Food candidate is missing");
  return rows[0];
}

async function askBrand(state: typeof State.State, config: LangGraphRunnableConfig) {
  const itemIndex = nextAmbiguous(state);
  const item = state.parsed[itemIndex];
  const candidates = state.resolved[itemIndex]?.candidates;
  if (!candidates) throw new Error("Missing brand candidates");

  const options: ParseQuestion["options"] = [];
  const brands = new Set<string>();
  for (const { id, brand } of candidates) {
    const key = brand?.trim().toLowerCase();
    if (!brand || !key || brands.has(key)) continue;
    brands.add(key);
    options.push({ label: brand, answer: { type: "candidate", id } });
  }
  options.push(
    { label: "일반·직접 만든 것", answer: { type: "generic" } },
    { label: "기타", answer: { type: "brand" }, needsText: true },
  );
  writeProgress(config, { step: "question", label: "질문을 준비하는 중" });
  const answer = interrupt<ParseQuestion, ParseAnswer>({
    itemIndex,
    itemText: item.input,
    prompt: `${questionSubject(state.parsed, itemIndex)} 어느 걸 드셨어요?`,
    options,
  });
  if (answer.type === "quantity") throw new Error("Expected a brand answer");

  const parsed = [...state.parsed];
  const resolved = [...state.resolved];
  parsed[itemIndex] = { ...item, brand: answer.type === "brand" ? answer.brand.trim() : null };
  const row = await findAnsweredFood(parsed[itemIndex], candidates, answer);
  resolved[itemIndex] = row ? fromRow(row) : null;
  return {
    parsed,
    resolved,
    answeredIdx: [...state.answeredIdx, itemIndex],
    unresolvedIdx: row ? state.unresolvedIdx : [...state.unresolvedIdx, itemIndex],
  };
}

async function lookupItem(item: SplitItem, references: FoodReference[]): Promise<ResolvedItem> {
  const usedReferences = (names: string[]) => [...new Set(names)].flatMap((name) => {
    const reference = references.find((candidate) => candidate.name === name);
    return reference ? [{ name, score: reference.score }] : [];
  });
  let lookup: Awaited<ReturnType<typeof lookupFoodOnWeb>>;
  try {
    lookup = await lookupFoodOnWeb(item.name, item.brand, references);
  } catch {
    const { output: { referenceNames, ...estimate } } = await generateText({
      model: MODEL,
      output: Output.object({ schema: EstimateSchema }),
      prompt: `한국에서 먹는 "${displayName(item)}"의 일반적인 1회 제공량 단위와 중량(g), 100g당 영양성분을 추정하라.\n\n${referencePrompt(references)}`,
    });
    return {
      ...estimate, unit: normalizeUnit(estimate.unit), name: item.name, brand: item.brand,
      source: "ai", references: usedReferences(referenceNames),
    };
  }

  const { name, gramsPerUnit, per100g, sourceUrl, isEstimate } = lookup;
  const brand = item.brand === null ? null : lookup.brand;
  const unit = normalizeUnit(lookup.unit);
  const source = sourceUrl ? "web" : "ai";
  const referencesUsed = source === "ai" && !lookup.found ? usedReferences(lookup.referenceNames) : undefined;
  const vector = await foodEmbedding(name, brand);
  try {
    const inserted = await sql`
      insert into food_items
        (name, brand, unit, grams_per_unit, kcal, carbs, protein, fat, sodium, source, source_url, is_estimate, embedding)
      values
        (${name}, ${brand}, ${unit}, ${gramsPerUnit}, ${per100g.kcal}, ${per100g.carbs}, ${per100g.protein},
         ${per100g.fat}, ${per100g.sodium}, ${source}, ${sourceUrl}, ${isEstimate || !sourceUrl}, ${vector}::vector)
      on conflict (lower(name), coalesce(lower(brand), '')) do nothing
      returning *
    ` as FoodRow[];
    if (inserted[0]) return { ...fromRow(inserted[0], inserted[0].source), references: referencesUsed };

    const existing = await sql`
      select * from food_items
      where lower(name) = lower(${name})
        and coalesce(lower(brand), '') = coalesce(lower(${brand}), '')
    ` as FoodRow[];
    if (existing[0]) return fromRow(existing[0], existing[0].source);
  } catch {
    console.warn("Food lookup cache write failed");
  }
  return { name, brand, unit, gramsPerUnit, per100g, source, sourceUrl: sourceUrl ?? undefined, references: referencesUsed };
}

async function lookupOne({ index, item }: { index: number; item: SplitItem }, config: LangGraphRunnableConfig) {
  const { name } = item;
  writeProgress(config, { step: "webLookup", label: `'${name}' 웹에서 찾는 중`, item: name });
  const nearest = await nearestFoods(item);
  const references = nearest.filter(({ score }) => score >= REFERENCE_MIN).map((row) => ({
    ...fromRow(row), name: displayName(row), score: row.score,
  }));
  const label = references.length
    ? `'${name}' 비슷한 음식: ${references.map((ref) => `${ref.name} ${ref.score.toFixed(2)}`).join(", ")}`
    : `'${name}' 비슷한 음식 없음`;
  writeProgress(config, { step: "webLookup", label, item: name });
  const food = await lookupItem(item, references);
  writeProgress(config, { step: "webLookupDone", label: `'${name}' 찾음`, item: name });
  return { lookups: { [index]: food } };
}

function joinLookups({ resolved, lookups, unresolvedIdx }: typeof State.State) {
  const updated = [...resolved];
  for (const index of unresolvedIdx) updated[index] = lookups[index];
  return { resolved: updated };
}

function mismatchedAmount(item: SplitItem, unit: string): string | null {
  if (item.explicitGrams !== null || !unit) return null;
  const amount = inputAmount(item.input);
  return amount && !sameUnit(amount.unit, unit) ? amount.text : null;
}

function nextQuantity({ parsed, resolved, quantities }: typeof State.State) {
  return parsed.findIndex((item, index) => quantities?.[index] === undefined && (
    !hasExplicitQuantity(item.input) || mismatchedAmount(item, normalizeUnit(resolved[index]?.unit ?? "")) !== null
  ));
}

function afterQuantity(state: typeof State.State) {
  return nextQuantity(state) === -1 ? "assemble" : "askQuantity";
}

function askQuantity(state: typeof State.State, config: LangGraphRunnableConfig) {
  const itemIndex = nextQuantity(state);
  const item = state.parsed[itemIndex];
  const resolvedUnit = normalizeUnit(state.resolved[itemIndex]?.unit ?? "");
  const unit = resolvedUnit || "인분";
  const typedAmount = mismatchedAmount(item, resolvedUnit);
  const prompt = `${questionSubject(state.parsed, itemIndex)} 몇 ${unit} 드셨어요?`;
  const options: ParseQuestion["options"] = [0.5, 1, 1.5, 2].map((value) => ({
    label: value === 0.5 ? `반 ${unit}` : `${value}${unit}`,
    answer: { type: "quantity", value },
    isDefault: value === 1,
  }));
  options.push({ label: "직접 입력", answer: { type: "quantity" }, needsText: true, unit });
  writeProgress(config, { step: "question", label: "질문을 준비하는 중" });
  const answer = interrupt<ParseQuestion, ParseAnswer>({
    itemIndex,
    itemText: item.input,
    prompt: typedAmount === null
      ? prompt
      : `${prompt} 입력하신 '${typedAmount}'은(는) ${unit} 단위로 계산할 수 없어서 여쭤봐요.`,
    options,
  });
  if (answer.type !== "quantity") throw new Error("Expected a quantity answer");
  return { quantities: { ...state.quantities, [itemIndex]: answer.value } };
}

function assemble({ parsed, resolved, quantities }: typeof State.State, config: LangGraphRunnableConfig) {
  writeProgress(config, { step: "assemble", label: "영양성분 계산 중" });
  const items = parsed.map((item, index): MealItem => {
    const food = resolved[index];
    if (!food) throw new Error(`Missing resolution for meal item ${index}`);
    const resolvedUnit = normalizeUnit(food.unit);
    const explicit = hasExplicitQuantity(item.input) && mismatchedAmount(item, resolvedUnit) === null;
    const quantity = quantities?.[index] ?? 1;
    const grams = explicit
      ? item.explicitGrams ?? item.quantity * food.gramsPerUnit
      : quantity * food.gramsPerUnit;
    return {
      name: displayName(food),
      quantity: explicit ? Math.round((grams / food.gramsPerUnit) * 100) / 100 : quantity,
      unit: explicit ? food.unit : resolvedUnit || "인분",
      grams: Math.round(grams * 10) / 10,
      per100g: food.per100g,
      source: food.source,
      sourceUrl: food.sourceUrl,
      references: food.references,
      candidates: food.candidates,
    };
  });
  return { items };
}

const checkpointer = PostgresSaver.fromConnString(process.env.DATABASE_URL!);

const graph = new StateGraph(State)
  .addNode("split", split)
  .addNode("resolve", resolve)
  .addNode("askBrand", askBrand)
  .addNode("lookupOne", lookupOne, { retryPolicy: { maxAttempts: 2 } })
  .addNode("joinLookups", joinLookups)
  .addNode("askQuantity", askQuantity)
  .addNode("assemble", assemble)
  .addEdge(START, "split")
  .addEdge("split", "resolve")
  .addConditionalEdges("resolve", afterResolution, ["askBrand", "lookupOne", "askQuantity", "assemble"])
  .addConditionalEdges("askBrand", afterResolution, ["askBrand", "lookupOne", "askQuantity", "assemble"])
  .addEdge("lookupOne", "joinLookups")
  .addConditionalEdges("joinLookups", afterQuantity, ["askQuantity", "assemble"])
  .addConditionalEdges("askQuantity", afterQuantity, ["askQuantity", "assemble"])
  .addEdge("assemble", END)
  .compile({ checkpointer });

type Emit = (event: StreamEvent) => void;
type ParseUpdate = {
  __interrupt__?: { value: ParseQuestion }[];
  assemble?: { items: MealItem[] };
};

async function runParseStream(
  threadId: string,
  input: Parameters<typeof graph.stream>[0],
  emit: Emit,
): Promise<ParseResult> {
  const stream = await graph.stream(input, {
    configurable: { thread_id: threadId },
    streamMode: ["updates", "custom"],
  });

  let pending: ParseQuestion | undefined;
  let items: MealItem[] | undefined;
  for await (const chunk of stream) {
    const [mode, data] = chunk as ["custom", Progress] | ["updates", ParseUpdate];
    if (mode === "custom") {
      emit({ type: "progress", ...data });
    } else {
      pending ??= data.__interrupt__?.[0]?.value;
      items = data.assemble?.items ?? items;
      for (const node of Object.keys(data)) {
        if (node !== "__interrupt__" && node !== "__metadata__") emit({ type: "node", node });
      }
    }
  }

  if (pending) return { status: "question", threadId, question: pending };
  if (!items) throw new Error("Missing parse result");
  return { status: "done", items };
}

export function streamParse(text: string, foods: Food[], emit: Emit) {
  return runParseStream(crypto.randomUUID(), { text, foods }, emit);
}

export function streamAnswer(threadId: string, answer: ParseAnswer, emit: Emit) {
  return runParseStream(threadId, new Command({ resume: answer }), emit);
}

export function startParse(text: string, foods: Food[]) {
  return streamParse(text, foods, () => {});
}

export function answerParse(threadId: string, answer: ParseAnswer) {
  return streamAnswer(threadId, answer, () => {});
}
