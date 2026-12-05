import { requireAuth } from "./_lib/auth.js";
import { sql } from "./_lib/db.js";
import { upsertFood } from "./_lib/foods.js";
import { itemNutrients, sumNutrients } from "../src/lib/nutrition.js";
import type { Meal } from "../src/lib/types.js";
import { z } from "zod";
import { DateSchema, SaveMealSchema } from "./_lib/schemas.js";

const RangeSchema = z.object({ from: DateSchema, to: DateSchema }).refine(({ from, to }) =>
  from <= to && Date.parse(to) - Date.parse(from) <= 30 * 86_400_000,
);

export async function GET(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;

  const params = new URL(req.url).searchParams;
  if (params.has("from") || params.has("to")) {
    const range = RangeSchema.safeParse({ from: params.get("from"), to: params.get("to") });
    if (!range.success) {
      return Response.json({ error: "조회 기간은 YYYY-MM-DD 형식으로 최대 31일까지 지정해 주세요." }, { status: 400 });
    }

    const { from, to } = range.data;
    const rows = await sql`
      select to_char(eaten_on, 'YYYY-MM-DD') as day, sum(kcal) as kcal
      from meals
      where eaten_on between ${from}::date and ${to}::date
      group by eaten_on
      order by eaten_on
    `;
    return Response.json({ days: rows.map(({ day, kcal }) => ({ day, kcal: Number(kcal) })) });
  }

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
