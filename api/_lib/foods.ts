import { sql } from "./db.js";
import type { Food, Nutrients } from "../../src/lib/types.js";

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

export async function upsertFood(food: {
  name: string;
  unit: string;
  gramsPerUnit: number;
  per100g: Nutrients;
}) {
  const { name, unit, gramsPerUnit, per100g: n } = food;
  await sql`
    insert into foods (name, unit, grams_per_unit, kcal, carbs, protein, fat, sodium)
    values (${name}, ${unit}, ${gramsPerUnit}, ${n.kcal}, ${n.carbs}, ${n.protein}, ${n.fat}, ${n.sodium})
    on conflict (name) do update set
      unit = excluded.unit, grams_per_unit = excluded.grams_per_unit,
      kcal = excluded.kcal, carbs = excluded.carbs, protein = excluded.protein,
      fat = excluded.fat, sodium = excluded.sodium
  `;
}
