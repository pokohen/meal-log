import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHUNK_OVERLAP, CHUNK_SIZE, chunkText, splitGuideDocument } from "../api/_lib/chunk.ts";

const demo = "ABCDEFGHIJKL";
assert.deepEqual(chunkText(demo, 5, 2), [
  { index: 0, start: 0, end: 5, content: "ABCDE" },
  { index: 1, start: 3, end: 8, content: "DEFGH" },
  { index: 2, start: 6, end: 11, content: "GHIJK" },
  { index: 3, start: 9, end: 12, content: "JKL" },
]);
assert.deepEqual(chunkText(demo, 5, 0).map(({ content }) => content), ["ABCDE", "FGHIJ", "KL"]);
assert.deepEqual(chunkText(demo, 7, 2).map(({ content }) => content), ["ABCDEFG", "FGHIJKL"]);
for (const [size, overlap] of [[5, -1], [5, 5], [5, 6], [0, 0], [5, 0.5]]) {
  assert.throws(() => chunkText(demo, size, overlap), RangeError);
}

const document = readFileSync(new URL("../db/docs/dietary-guidelines-2021.txt", import.meta.url), "utf8");
const { header, body } = splitGuideDocument(document);
assert.ok(header.includes("공공누리 제1유형"));
assert.ok(body.startsWith("건강한 식생활을 실천해요!"));
const chunks = chunkText(body, CHUNK_SIZE, CHUNK_OVERLAP);
assert.ok(chunks.length > 1);
assert.equal(chunks.at(-1).end, body.length);
for (const [index, chunk] of chunks.entries()) {
  assert.equal(chunk.index, index);
  assert.equal(chunk.content, body.slice(chunk.start, chunk.end));
  if (index === 0) continue;
  const previous = chunks[index - 1];
  assert.equal(previous.end - chunk.start, CHUNK_OVERLAP);
  assert.equal(previous.content.slice(-CHUNK_OVERLAP), chunk.content.slice(0, CHUNK_OVERLAP));
}
console.log(`Chunk demo and ${chunks.length} guideline chunks passed.`);
