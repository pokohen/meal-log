import { SESSION_COOKIE, sessionToken } from "./_lib/auth.js";

export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({ password: "" }));
  if (!process.env.APP_PASSWORD || password !== process.env.APP_PASSWORD) {
    return Response.json({ error: "비밀번호가 맞지 않아요." }, { status: 401 });
  }
  const secure = process.env.VERCEL_ENV ? "; Secure" : "";
  return Response.json(
    { ok: true },
    {
      headers: {
        "Set-Cookie": `${SESSION_COOKIE}=${await sessionToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 180}${secure}`,
      },
    },
  );
}
