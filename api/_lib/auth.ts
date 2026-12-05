export const SESSION_COOKIE = "meal_session";

/** 비밀번호에서 세션 토큰을 만든다. 비밀번호를 바꾸면 기존 세션은 모두 무효가 된다. */
export async function sessionToken(): Promise<string> {
  const password = process.env.APP_PASSWORD;
  if (!password) throw new Error("APP_PASSWORD is not set");
  const data = new TextEncoder().encode(`meal-log:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
}

/** 로그인 쿠키가 맞으면 null, 아니면 401 응답을 돌려준다. */
export async function requireAuth(req: Request): Promise<Response | null> {
  if (readCookie(req, SESSION_COOKIE) === (await sessionToken())) return null;
  return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
}
