import { sql } from "@/lib/db";
import { itemNutrients, sumNutrients } from "@/lib/nutrition";
import { SaveMealSchema, type Meal } from "@/lib/types";

export async function GET(req: Request) {
  const date = new URL(req.url).searchParams.get("date");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return Response.json({ error: "date=YYYY-MM-DD 가 필요해요." }, { status: 400 });
  }
  const rows = (await sql`
    select id, meal_type, raw_input, items, kcal, carbs, protein, fat, sodium
    from meals where eaten_on = ${date} order by created_at
  `) as Meal[];
  const meals = rows.map((m) => ({
    ...m,
    kcal: Number(m.kcal),
    carbs: Number(m.carbs),
    protein: Number(m.protein),
    fat: Number(m.fat),
    sodium: Number(m.sodium),
  }));
  return Response.json({ meals });
}

export async function POST(req: Request) {
  const body = SaveMealSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "형식이 올바르지 않아요." }, { status: 400 });

  const { eatenOn, mealType, rawInput, items } = body.data;
  const t = sumNutrients(items.map(itemNutrients));
  const [row] = await sql`
    insert into meals (eaten_on, meal_type, raw_input, items, kcal, carbs, protein, fat, sodium)
    values (${eatenOn}, ${mealType}, ${rawInput}, ${JSON.stringify(items)}::jsonb,
            ${t.kcal}, ${t.carbs}, ${t.protein}, ${t.fat}, ${t.sodium})
    returning id
  `;
  return Response.json({ id: row.id });
}
