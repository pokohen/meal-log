import { z } from "zod";
import { listFoods } from "@/lib/foods";
import { parseMeal } from "@/lib/parse";

const Body = z.object({ text: z.string().trim().min(1).max(500) });

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "입력이 비어 있어요." }, { status: 400 });

  try {
    const items = await parseMeal(body.data.text, await listFoods());
    return Response.json({ items });
  } catch (err) {
    console.error("parse failed", err);
    return Response.json({ error: "파싱에 실패했어요. 다시 시도해 주세요." }, { status: 502 });
  }
}
