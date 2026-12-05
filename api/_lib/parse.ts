import { generateText, Output } from "ai";
import { z } from "zod";
import type { Food, MealItem } from "../../src/lib/types.js";
import { NutrientsSchema } from "./schemas.js";

// AI Gateway 무료 티어에서 쓸 수 있는 모델. 크레딧을 충전하면 PARSE_MODEL로 바꿀 수 있다.
const MODEL = process.env.PARSE_MODEL || "openai/gpt-oss-120b";

/** LLM이 채워야 하는 형식. 스키마에 맞지 않으면 SDK가 에러를 던진다. */
const ParsedSchema = z.object({
  items: z.array(
    z.object({
      input: z.string().describe("원문에서 이 항목에 해당하는 부분. 예: '특란5'"),
      name: z.string().describe("음식 이름. 사전에 있으면 사전의 name을 그대로"),
      dictName: z
        .string()
        .nullable()
        .describe("사전 항목과 같은 음식이면 그 name, 아니면 null"),
      quantity: z.number().describe("수량. 숫자가 없으면 1"),
      explicitGrams: z
        .number()
        .nullable()
        .describe("사용자가 g 또는 ml로 양을 직접 적었으면 그 값(예: '밥200g' → 200), 아니면 null"),
      unit: z.string().describe("단위. 사전 항목이면 사전의 unit, 아니면 가장 흔한 1회 단위"),
      grams: z.number().describe("총 섭취 중량(g) 추정치"),
      per100g: NutrientsSchema.describe("100g당 영양성분 추정치 (한국 식품 기준)"),
    }),
  ),
});

function buildPrompt(text: string, foods: Food[]) {
  const dict = foods
    .map((f) => `- ${f.name}${f.aliases.length ? ` (${f.aliases.join(", ")})` : ""}: 1${f.unit} = ${f.grams_per_unit}g`)
    .join("\n");

  return `사용자가 먹은 음식을 '이름+수량' 형태로 짧게 적었다. 각 항목을 분리해서 구조화하라.

규칙:
- 공백, 쉼표, 줄바꿈으로 항목이 나뉜다. 붙여 쓴 경우(예: "밥1김치조금")도 나눈다.
- 숫자 뒤에 g/ml가 붙으면(예: "밥200g") 수량이 아니라 explicitGrams이고, quantity는 1로 둔다.
- 이름 뒤 숫자(단위 없음)는 수량이다. "반"은 0.5, "조금"은 0.3, 숫자가 없으면 1.
- 아래 사전에 있는 음식(별칭 포함)이면 dictName에 사전 name을 넣고, unit은 사전 단위를 쓴다.
- 사전에 없으면 dictName은 null, 한국에서 흔한 1회 단위와 중량, 100g당 영양성분을 추정한다.
- 음식이 아닌 내용은 무시한다.

내 사전:
${dict || "(비어 있음)"}

입력: ${text}`;
}

export async function parseMeal(text: string, foods: Food[]): Promise<MealItem[]> {
  const { output } = await generateText({
    model: MODEL,
    output: Output.object({ schema: ParsedSchema }),
    prompt: buildPrompt(text, foods),
  });

  // 이름과 별칭으로 찾는다. LLM이 dictName을 놓쳐도 서버에서 한 번 더 맞춰 본다.
  const byName = new Map<string, Food>();
  for (const f of foods) for (const n of [f.name, ...f.aliases]) byName.set(n, f);

  // 사전에 있는 음식은 LLM 추정치 대신 사전 값으로 계산한다.
  return output.items.map((it): MealItem => {
    const food = byName.get(it.dictName ?? "") ?? byName.get(it.name.trim());
    if (food) {
      const grams = it.explicitGrams ?? it.quantity * food.grams_per_unit;
      return {
        name: food.name,
        quantity: Math.round((grams / food.grams_per_unit) * 100) / 100,
        unit: food.unit,
        grams: Math.round(grams * 10) / 10,
        per100g: food.per100g,
        source: "dict",
      };
    }
    return {
      name: it.name,
      quantity: it.quantity,
      unit: it.unit,
      grams: it.explicitGrams ?? it.grams,
      per100g: it.per100g,
      source: "ai",
    };
  });
}
