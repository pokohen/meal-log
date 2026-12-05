import assert from "node:assert/strict";
import { splitNdjsonLines } from "../src/lib/ndjson.ts";

const events = [
  { type: "progress", step: "split", label: "음식을 나누는 중" },
  { type: "progress", step: "webLookup", label: "'제육도시락' 웹에서 찾는 중", item: "제육도시락" },
  { type: "node", node: "webLookup" },
  { type: "result", result: { status: "done", items: [] } },
];
const ndjson = events.map((event) => JSON.stringify(event)).join("\r\n") + "\n";
const bytes = new TextEncoder().encode(ndjson);

// Exercise every two-chunk boundary, including the middle of Korean UTF-8 characters.
for (let index = 0; index <= bytes.length; index++) {
  const decoder = new TextDecoder();
  const first = splitNdjsonLines("", decoder.decode(bytes.subarray(0, index), { stream: true }));
  const second = splitNdjsonLines(first.remainder, decoder.decode(bytes.subarray(index)));
  assert.deepEqual([...first.lines, ...second.lines].map((line) => JSON.parse(line)), events);
  assert.equal(second.remainder, "");
}

const unterminated = JSON.stringify(events.at(-1));
assert.deepEqual(splitNdjsonLines("", unterminated), { lines: [], remainder: unterminated });
assert.deepEqual(splitNdjsonLines(unterminated, "\n"), { lines: [unterminated], remainder: "" });

console.log("NDJSON chunk boundary checks passed.");
