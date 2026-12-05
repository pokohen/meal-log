import { z } from "zod";
import { DAILY_GOALS } from "../src/lib/nutrition.js";
import { requireAuth } from "./_lib/auth.js";
import { sql } from "./_lib/db.js";
import { recommendExercise } from "./_lib/exercise.js";
import { DateSchema } from "./_lib/schemas.js";

export const maxDuration = 120;
const RequestSchema = z.object({ date: DateSchema });

export async function POST(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;

  const body = RequestSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "날짜 형식이 올바르지 않아요." }, { status: 400 });

  const [total] = await sql`
    select coalesce(sum(kcal), 0) as kcal from meals where eaten_on = ${body.data.date}::date
  `;
  const kcal = Number(total.kcal);
  if (kcal === 0) {
    return Response.json({ error: "먼저 식사를 기록해 주세요." }, { status: 400 });
  }

  const bucket = Math.round(kcal / 100) * 100;
  const goal = DAILY_GOALS.kcal;
  const [cached] = await sql`
    select result from exercise_recs where kcal_bucket = ${bucket} and goal = ${goal}
  `;
  if (cached) return Response.json({ ...cached.result, kcal, bucket, goal, cached: true });

  let result: Awaited<ReturnType<typeof recommendExercise>>;
  try {
    result = await recommendExercise(bucket, goal);
  } catch {
    return Response.json({ error: "운동 추천을 불러오지 못했어요. 다시 시도해 주세요." }, { status: 502 });
  }

  const [saved] = await sql`
    insert into exercise_recs (kcal_bucket, goal, result)
    values (${bucket}, ${goal}, ${JSON.stringify(result)}::jsonb)
    on conflict (kcal_bucket, goal) do nothing
    returning result
  `;
  if (!saved) {
    const [existing] = await sql`
      select result from exercise_recs where kcal_bucket = ${bucket} and goal = ${goal}
    `;
    if (existing) return Response.json({ ...existing.result, kcal, bucket, goal, cached: true });
  }
  return Response.json({ ...result, kcal, bucket, goal, cached: false });
}
