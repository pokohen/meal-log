import assert from "node:assert/strict";
import { hasExplicitQuantity, topicParticle } from "../api/_lib/quantity.ts";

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

for (const [input, expected] of quantityCases) {
  assert.equal(hasExplicitQuantity(input), expected, input);
}
for (const [name, expected] of particleCases) {
  assert.equal(topicParticle(name), expected, name);
}

console.log(`Passed ${quantityCases.length + particleCases.length} quantity and particle checks.`);
