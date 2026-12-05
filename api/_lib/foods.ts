import { sql } from "./db.js";
import type { Food } from "../../src/lib/types.js";

type FoodRow = {
  name: string;
  aliases: string[];
  unit: string;
  grams_per_unit: string;
  kcal: string;
  carbs: string;
  protein: string;
  fat: string;
  sodium: string;
};

export async function listFoods(): Promise<Food[]> {
  const rows = (await sql`select * from foods order by name`) as FoodRow[];
  return rows.map((r) => ({
    name: r.name,
    aliases: r.aliases,
    unit: r.unit,
    grams_per_unit: Number(r.grams_per_unit),
    per100g: {
      kcal: Number(r.kcal),
      carbs: Number(r.carbs),
      protein: Number(r.protein),
      fat: Number(r.fat),
      sodium: Number(r.sodium),
    },
  }));
}
