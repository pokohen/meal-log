import { requireAuth } from "./_lib/auth.js";
import { sql } from "./_lib/db.js";
import { upsertFood } from "./_lib/foods.js";
import { itemNutrients, sumNutrients } from "../src/lib/nutrition.js";
import type { Meal } from "../src/lib/types.js";
import { SaveMealSchema } from "./_lib/schemas.js";

export async function GET(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;

  const params = new URL(req.url).searchParams;
  const date = params.get("date");
  const month = params.get("month");
  if (date === null && month !== null) {
    if (!/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return Response.json({ error: "month=YYYY-MM 가 필요해요." }, { status: 400 });
    }

    const start = `${month}-01`;
    const rows = await sql`
      select distinct to_char(eaten_on, 'YYYY-MM-DD') as day
      from meals
      where eaten_on >= ${start}::date and eaten_on < ${start}::date + interval '1 month'
      order by day
    `;
    return Response.json({ days: rows.map((row) => row.day) });
  }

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
  const denied = await requireAuth(req);
  if (denied) return denied;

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

  for (const item of items) {
    if (item.source === "dict" || item.quantity <= 0) continue;
    try {
      await upsertFood({
        name: item.name,
        unit: item.unit,
        gramsPerUnit: Math.round((item.grams / item.quantity) * 10) / 10,
        per100g: item.per100g,
      });
    } catch (error) {
      console.error("Meal food upsert failed", error);
    }
  }

  return Response.json({ id: row.id });
}

/** DELETE /api/meals?id=1 */
export async function DELETE(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;

  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "잘못된 id" }, { status: 400 });
  await sql`delete from meals where id = ${id}`;
  return new Response(null, { status: 204 });
}
