import assert from "node:assert/strict";
import { buildFallbackSplitItem, recoverBrand } from "../api/_lib/brand.ts";

const cases = [
  ["본도시락 제육덮밥1", "제육덮밥", [], "본도시락"],
  ["제육덮밥1", "제육덮밥", ["한솥"], null],
  ["밥 반공기", "밥", ["반공기"], null],
  ["한솥 치킨마요 2개", "치킨마요", [], "한솥"],
  ["치킨마요덮밥1", "치킨마요덮밥", ["한솥"], null],
  ["BRAND 치킨마요 2개", "치킨마요덮밥", ["Brand"], "Brand"],
  ["한솥 제육덮밥1", "한솥 제육덮밥", ["한솥"], null],
];

for (const [input, name, knownBrands, expected] of cases) {
  assert.equal(recoverBrand(input, name, knownBrands), expected, input);
}

console.log(`Passed ${cases.length} brand recovery checks.`);

const fallbackCases = [
  ["본도시락 제육도시락", "본도시락", "제육도시락"],
  ["제육덮밥", null, "제육덮밥"],
];

for (const [input, brand, name] of fallbackCases) {
  assert.deepEqual(buildFallbackSplitItem(input, ["본도시락", "한솥"]), {
    input, name, brand, quantity: 1, explicitGrams: null,
  });
}

console.log(`Passed ${fallbackCases.length} split fallback checks.`);
