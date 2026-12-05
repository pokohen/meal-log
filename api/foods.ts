import { requireAuth } from "./_lib/auth.js";
import { listFoods, upsertFood } from "./_lib/foods.js";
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

  await upsertFood(body.data);
  return Response.json({ ok: true });
}
