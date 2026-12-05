import { z } from "zod";
import { requireAuth } from "./_lib/auth.js";
import { listFoods } from "./_lib/foods.js";
import { startParse } from "./_lib/graph.js";

export const maxDuration = 120;

const Body = z.object({ text: z.string().trim().min(1).max(500) });

export async function POST(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "입력이 비어 있어요." }, { status: 400 });

  try {
    return Response.json(await startParse(body.data.text, await listFoods()));
  } catch (err) {
    console.error("parse failed", err);
    return Response.json({ error: "분석에 실패했어요. 다시 시도해 주세요." }, { status: 502 });
  }
}
