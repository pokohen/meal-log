import { z } from "zod";

export const NUTRIENTS = ["kcal", "carbs", "protein", "fat", "sodium"] as const;
export type Nutrient = (typeof NUTRIENTS)[number];

export const NutrientsSchema = z.object({
  kcal: z.number().describe("열량 kcal"),
  carbs: z.number().describe("탄수화물 g"),
  protein: z.number().describe("단백질 g"),
  fat: z.number().describe("지방 g"),
  sodium: z.number().describe("나트륨 mg"),
});
export type Nutrients = z.infer<typeof NutrientsSchema>;

/** 저장/화면에서 쓰는 한 줄 */
export const MealItemSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().positive(),
  unit: z.string(),
  grams: z.number().nonnegative(),
  per100g: NutrientsSchema,
  source: z.enum(["dict", "ai"]),
});
export type MealItem = z.infer<typeof MealItemSchema>;

export const MEAL_TYPES = ["아침", "점심", "저녁", "간식"] as const;

export const SaveMealSchema = z.object({
  eatenOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(MEAL_TYPES),
  rawInput: z.string(),
  items: z.array(MealItemSchema).min(1),
});

export const FoodSchema = z.object({
  name: z.string().min(1),
  unit: z.string().min(1),
  gramsPerUnit: z.number().positive(),
  per100g: NutrientsSchema,
});

export type Food = {
  name: string;
  aliases: string[];
  unit: string;
  grams_per_unit: number;
  per100g: Nutrients;
};

export type Meal = {
  id: number;
  meal_type: string;
  raw_input: string;
  items: MealItem[];
} & Nutrients;
