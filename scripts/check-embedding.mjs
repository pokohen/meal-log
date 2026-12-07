import assert from "node:assert/strict";
import { EMBEDDING_DIMENSIONS, foodEmbeddingText, toVector } from "../api/_lib/embedding.ts";
import { formatReferenceLine, referencePrompt } from "../api/_lib/food-references.ts";

const left = Array.from({ length: 4096 }, (_, index) => index % 2 === 0 ? 3 : 0);
const right = Array.from({ length: 4096 }, (_, index) => index % 2 === 0 ? 4 : 3);
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} ≈ ${expected}`);
const a = toVector(left);
const b = toVector(right);
assert.equal(EMBEDDING_DIMENSIONS, 1536);
assert.equal(a.length, 1536);
assert.equal(b.length, 1536);
close(Math.hypot(...a), 1);
close(Math.hypot(...b), 1);
close(dot(a, b), dot(left, right) / (Math.hypot(...left) * Math.hypot(...right)));
assert.deepEqual(toVector([...left.slice(0, 1536), ...Array(2560).fill(99)]), a);
assert.throws(() => toVector([]), /Invalid food embedding/);
assert.throws(() => toVector(Array(4096).fill(0)), /Invalid food embedding/);
assert.equal(foodEmbeddingText(" 제육덮밥 ", " 한솥 "), "한솥 제육덮밥");
assert.equal(foodEmbeddingText(" 제육덮밥 ", null), "제육덮밥");

const reference = {
  name: "한솥 제육덮밥",
  unit: "인분",
  gramsPerUnit: 350,
  per100g: { kcal: 150, carbs: 20, protein: 8, fat: 4, sodium: 340 },
  score: 0.793,
};
const line = "- 한솥 제육덮밥: 1인분=350g, 100g당 150kcal, 탄20 단8 지4 나트륨340mg (유사도 0.79)";
assert.equal(formatReferenceLine(reference), line);
assert.ok(referencePrompt([reference]).startsWith(`참고 자료:\n${line}\n`));
assert.ok(!referencePrompt([]).includes("참고 자료:\n"));

console.log("Embedding and reference formatting checks passed.");
