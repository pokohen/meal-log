import type { Nutrients } from "../../src/lib/types.js";

export type FoodReference = {
  name: string;
  unit: string;
  gramsPerUnit: number;
  per100g: Nutrients;
  score: number;
};

export function formatReferenceLine({ name, unit, gramsPerUnit, per100g, score }: FoodReference) {
  const { kcal, carbs, protein, fat, sodium } = per100g;
  return `- ${name}: 1${unit}=${gramsPerUnit}g, 100g당 ${kcal}kcal, 탄${carbs} 단${protein} 지${fat} 나트륨${sodium}mg (유사도 ${score.toFixed(2)})`;
}

export function referencePrompt(references: FoodReference[]) {
  const block = references.length ? `참고 자료:\n${references.map(formatReferenceLine).join("\n")}\n` : "";
  return `${block}공식 자료와 웹에서 확인한 영양정보를 우선한다. 공식 자료가 없고 추정이 필요한 경우에만 참고 자료를 추정의 기준으로 활용한다.
referenceNames에는 실제 추정에 사용한 참고 자료의 이름만 위에 적힌 그대로 넣는다. 사용한 참고 자료가 없으면 빈 배열을 반환한다.`;
}
