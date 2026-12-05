export const SESSION_COOKIE = "meal_session";

/** 비밀번호에서 세션 토큰을 만든다. 비밀번호를 바꾸면 기존 세션은 모두 무효가 된다. */
export async function sessionToken(): Promise<string> {
  const password = process.env.APP_PASSWORD;
  if (!password) throw new Error("APP_PASSWORD is not set");
  const data = new TextEncoder().encode(`meal-log:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
