import { z } from "zod";
import { requireAuth } from "./_lib/auth.js";
import { streamAnswer } from "./_lib/graph.js";
import { parseStreamResponse } from "./_lib/parse-stream.js";
import { ParseAnswerSchema } from "./_lib/schemas.js";

export const maxDuration = 120;

const Body = z.object({
  threadId: z.uuid(),
  answer: ParseAnswerSchema,
});

export async function POST(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "답변을 확인해 주세요." }, { status: 400 });

  const { threadId, answer } = body.data;
  return parseStreamResponse("parse-answer", "답변을 처리하지 못했어요. 다시 시도해 주세요.", (emit) =>
    streamAnswer(threadId, answer, emit),
  );
}
