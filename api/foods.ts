import { requireAuth } from "./_lib/auth.js";
import { sql } from "./_lib/db.js";
import { listFoods } from "./_lib/foods.js";
import { FoodSchema } from "./_lib/schemas.js";

export async function GET(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  return Response.json({ foods: await listFoods() });
}

/** AI가 추정한 음식을 내 사전에 저장(같은 이름이면 덮어쓰기) */
export async function POST(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;

  const body = FoodSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "형식이 올바르지 않아요." }, { status: 400 });

  const { name, unit, gramsPerUnit, per100g: n } = body.data;
  await sql`
    insert into foods (name, unit, grams_per_unit, kcal, carbs, protein, fat, sodium)
    values (${name}, ${unit}, ${gramsPerUnit}, ${n.kcal}, ${n.carbs}, ${n.protein}, ${n.fat}, ${n.sodium})
    on conflict (name) do update set
      unit = excluded.unit, grams_per_unit = excluded.grams_per_unit,
      kcal = excluded.kcal, carbs = excluded.carbs, protein = excluded.protein,
      fat = excluded.fat, sodium = excluded.sodium
  `;
  return Response.json({ ok: true });
}
