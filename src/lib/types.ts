export const NUTRIENTS = ["kcal", "carbs", "protein", "fat", "sodium"] as const;
export type Nutrient = (typeof NUTRIENTS)[number];
export type Nutrients = Record<Nutrient, number>;

export const MEAL_TYPES = ["아침", "점심", "저녁", "간식"] as const;
export const MEAL_EMOJI: Record<string, string> = { 아침: "🍳", 점심: "🍚", 저녁: "🍲", 간식: "🍪" };

/** 저장/화면에서 쓰는 한 줄 */
export type MealItem = {
  name: string;
  quantity: number;
  unit: string;
  grams: number;
  per100g: Nutrients;
  source: "dict" | "db" | "web" | "ai";
  sourceUrl?: string;
  references?: { name: string; score: number }[];
  candidates?: { id: number; name: string; brand: string | null }[];
};

export type Food = {
  name: string;
  aliases: string[];
  unit: string;
  grams_per_unit: number;
  per100g: Nutrients;
};

export type ParseAnswer =
  | { type: "candidate"; id: number }
  | { type: "generic" }
  | { type: "brand"; brand: string }
  | { type: "quantity"; value: number };

export type ParseQuestion = {
  itemIndex: number;
  itemText: string;
  prompt: string;
  options: (
    | { label: string; answer: Exclude<ParseAnswer, { type: "brand" }>; needsText?: false; isDefault?: boolean }
    | { label: string; answer: { type: "brand" }; needsText: true }
    | { label: string; answer: { type: "quantity" }; needsText: true; unit: string }
  )[];
};

export type ParseResult =
  | { status: "done"; items: MealItem[] }
  | { status: "question"; threadId: string; question: ParseQuestion };

export type StreamEvent =
  | { type: "progress"; step: "split" | "resolve" | "webLookup" | "webLookupDone" | "question" | "assemble"; label: string; item?: string }
  | { type: "node"; node: string };

export type StreamMessage<T> =
  | StreamEvent
  | { type: "result"; result: T }
  | { type: "error"; message: string };

export type Meal = {
  id: number;
  meal_type: string;
  raw_input: string;
  items: MealItem[];
} & Nutrients;
