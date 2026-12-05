import { NUTRIENTS, type MealItem, type Nutrients } from "./types.js";

const round1 = (n: number) => Math.round(n * 10) / 10;

export function itemNutrients(item: Pick<MealItem, "grams" | "per100g">): Nutrients {
  const out = {} as Nutrients;
  for (const k of NUTRIENTS) out[k] = round1((item.per100g[k] * item.grams) / 100);
  return out;
}

export function sumNutrients(list: Nutrients[]): Nutrients {
  const out = { kcal: 0, carbs: 0, protein: 0, fat: 0, sodium: 0 };
  for (const n of list) for (const k of NUTRIENTS) out[k] += Number(n[k]);
  for (const k of NUTRIENTS) out[k] = round1(out[k]);
  return out;
}

/** 하루 목표치. 필요에 맞게 수정하세요. */
export const DAILY_GOALS: Nutrients = {
  kcal: 2000,
  carbs: 250,
  protein: 120,
  fat: 65,
  sodium: 2000,
};

export const LABELS: Record<keyof Nutrients, { name: string; unit: string }> = {
  kcal: { name: "열량", unit: "kcal" },
  carbs: { name: "탄수화물", unit: "g" },
  protein: { name: "단백질", unit: "g" },
  fat: { name: "지방", unit: "g" },
  sodium: { name: "나트륨", unit: "mg" },
};
