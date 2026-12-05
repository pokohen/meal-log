import { splitNdjsonLines } from "./ndjson.js";
import type { StreamEvent, StreamMessage } from "./types.js";

export const AUTH_REQUIRED_EVENT = "auth:required";

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(path, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  await checkResponse(res);
  if (res.status === 204) return undefined as T;
  return await res.json().catch(() => ({})) as T;
}

async function checkResponse(res: Response) {
  if (res.status === 401) window.dispatchEvent(new Event(AUTH_REQUIRED_EVENT));
  if (res.ok) return;
  const data = await res.json().catch(() => ({}));
  throw new Error(data?.error ?? "문제가 생겼어요. 잠시 후 다시 시도해 주세요.");
}

export async function streamApi<T>(path: string, body: unknown, onEvent: (event: StreamEvent) => void): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  await checkResponse(res);

  const reader = res.body?.getReader();
  const incompleteMessage = "분석 결과를 받지 못했어요. 다시 시도해 주세요.";
  if (!reader) throw new Error(incompleteMessage);

  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      const chunk = decoder.decode(value, { stream: !done });
      const { lines, remainder } = splitNdjsonLines(buffer, done ? chunk + "\n" : chunk);
      buffer = remainder;
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as StreamMessage<T>;
        if (event.type === "result") return event.result;
        if (event.type === "error") throw new Error(event.message);
        if (event.type === "progress" || event.type === "node") onEvent(event);
      }
      if (done) throw new Error(incompleteMessage);
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
