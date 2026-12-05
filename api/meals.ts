import { requireAuth } from "./_lib/auth.js";
import { sql } from "./_lib/db.js";
import { itemNutrients, sumNutrients } from "../src/lib/nutrition.js";
import type { Meal } from "../src/lib/types.js";
import { SaveMealSchema } from "./_lib/schemas.js";

export async function GET(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;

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
