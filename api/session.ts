import { requireAuth } from "./_lib/auth.js";

export async function GET(req: Request) {
  return (await requireAuth(req)) ?? Response.json({ ok: true });
}
