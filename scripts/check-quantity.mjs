import assert from "node:assert/strict";
import { hasExplicitQuantity, inputAmount, inputUnit, sameUnit, topicParticle } from "../api/_lib/quantity.ts";

const quantityCases = [
  ["제육덮밥", false],
  ["제육덮밥1", true],
  ["제육덮밥 2인분", true],
  ["밥 반공기", true],
  ["밥 공기 반", true],
  ["계란 두 개", true],
  ["한솥 치킨마요", false],
  ["반찬", false],
];

const particleCases = [
  ["제육덮밥", "은"],
  ["치킨마요", "는"],
  ["우유 ", "는"],
  ["KFC", "은(는)"],
  ["비타민C", "은(는)"],
];

const inputUnitCases = [
  ["굽네 고추바사삭 2조각", "조각"],
  ["계란 두 개", "개"],
  ["밥 반공기", "공기"],
  ["제육덮밥2", null],
  ["밥200g", null],
  ["우유200ml", null],
  ["물 1.5 컵", "컵"],
  ["돈까스 2인분", "인분"],
  ["치킨", null],
];

const sameUnitCases = [
  [" 마리 ", "마리", true],
  ["공기".normalize("NFD"), "공기", true],
  ["인분", "그릇", true],
  ["접시", "인분", true],
  ["그릇", "접시", true],
  ["공기", "그릇", false],
  ["조각", "마리", false],
];

for (const [input, expected] of quantityCases) {
  assert.equal(hasExplicitQuantity(input), expected, input);
}
for (const [name, expected] of particleCases) {
  assert.equal(topicParticle(name), expected, name);
}
for (const [input, expected] of inputUnitCases) {
  assert.equal(inputUnit(input), expected, input);
}
for (const [a, b, expected] of sameUnitCases) {
  assert.equal(sameUnit(a, b), expected, `${a}, ${b}`);
}
assert.deepEqual(inputAmount("굽네 고추바사삭 2조각"), { text: "2조각", unit: "조각" });
assert.deepEqual(inputAmount("물 1.5 컵"), { text: "1.5 컵", unit: "컵" });

console.log(`Passed ${quantityCases.length + particleCases.length + inputUnitCases.length + sameUnitCases.length + 2} quantity, unit, and particle checks.`);
