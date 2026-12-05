import { z } from "zod";
import { requireAuth } from "./_lib/auth.js";
import { answerParse } from "./_lib/graph.js";

export const maxDuration = 60;

const Body = z.object({
  threadId: z.uuid(),
  answer: z.discriminatedUnion("type", [
    z.object({ type: z.literal("candidate"), id: z.number().int().positive() }),
    z.object({ type: z.literal("generic") }),
    z.object({ type: z.literal("brand"), brand: z.string().trim().min(1).max(40) }),
  ]),
});

export async function POST(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "답변을 확인해 주세요." }, { status: 400 });

  try {
    const { threadId, answer } = body.data;
    return Response.json(await answerParse(threadId, answer));
  } catch (err) {
    console.error("parse answer failed", err);
    return Response.json({ error: "답변을 처리하지 못했어요. 다시 시도해 주세요." }, { status: 502 });
  }
}
