import { z } from "zod";
import { MEAL_TYPES } from "../../src/lib/types.js";

export const DateSchema = z.iso.date().refine((day) => !day.startsWith("0000-"));

export const ParseAnswerSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("candidate"), id: z.number().int().positive() }),
  z.object({ type: z.literal("generic") }),
  z.object({ type: z.literal("brand"), brand: z.string().trim().min(1).max(40) }),
  z.object({ type: z.literal("quantity"), value: z.number().positive().max(20) }),
]);

export const NutrientsSchema = z.object({
  kcal: z.number().describe("열량 kcal"),
  carbs: z.number().describe("탄수화물 g"),
  protein: z.number().describe("단백질 g"),
  fat: z.number().describe("지방 g"),
  sodium: z.number().describe("나트륨 mg"),
});

export const MealItemSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().positive(),
  unit: z.string(),
  grams: z.number().nonnegative(),
  per100g: NutrientsSchema,
  source: z.enum(["dict", "db", "web", "ai"]),
  sourceUrl: z.url({ protocol: /^https?$/ }).optional(),
  candidates: z.array(z.object({ id: z.number().int(), name: z.string(), brand: z.string().nullable() })).optional(),
});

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
