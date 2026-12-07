import assert from "node:assert/strict";
import { restoreSplitName } from "../api/_lib/split-guard.ts";

const seed = [
  { name: "간장", aliases: ["진간장", "양조간장"] },
  { name: "특란", aliases: ["계란", "달걀"] },
  { name: "버터", aliases: ["가염버터"] },
  { name: "밥", aliases: ["쌀밥", "흰밥", "공기밥"] },
];
const withWhiteRiceAlias = seed.map((food) => food.name === "밥"
  ? { ...food, aliases: [...food.aliases, "흰쌀밥"] }
  : food);

const cases = [
  ["동네분식 김치제육치즈밥", "밥", "동네분식", "김치제육치즈밥"],
  ["동네분식 김치제육치즈밥", "밥", null, "김치제육치즈밥"],
  ["김치제육치즈밥1공기", "밥", null, "김치제육치즈밥"],
  ["김치제육치즈밥반공기", "밥", null, "김치제육치즈밥"],
  ["밥 반공기", "밥", null, "밥"],
  ["밥반공기", "밥", null, "밥"],
  ["공기밥 1", "밥", null, "밥"],
  ["공기밥 1", "공기밥", null, "공기밥"],
  ["밥1김치조금", "밥", null, "밥"],
  ["밥1김치조금", "김치", null, "김치"],
  ["흰쌀밥", "밥", null, "흰쌀밥"],
  ["흰쌀밥", "밥", null, "밥", withWhiteRiceAlias],
  ["김치계란말이", "계란", null, "김치계란말이"],
  ["김치제육치즈밥집 떡볶이", "밥", "김치제육치즈밥집", "밥"],
];

for (const [input, name, brand, expected, dictionary = seed] of cases) {
  assert.equal(restoreSplitName({ input, name, brand }, dictionary), expected, `${input} → ${name}`);
}

console.log(`Passed ${cases.length} split guard checks.`);
