import type { ParseResult, StreamEvent, StreamMessage } from "../../src/lib/types.js";

export function parseStreamResponse(
  stage: "parse" | "parse-answer",
  errorMessage: string,
  run: (emit: (event: StreamEvent) => void) => Promise<ParseResult>,
) {
  const encoder = new TextEncoder();
  let canceled = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      function send(message: StreamMessage<ParseResult>) {
        if (!canceled) controller.enqueue(encoder.encode(JSON.stringify(message) + "\n"));
      }

      try {
        send({ type: "result", result: await run(send) });
      } catch {
        console.error(`${stage} failed`);
        send({ type: "error", message: errorMessage });
      } finally {
        if (!canceled) controller.close();
      }
    },
    cancel() {
      canceled = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
