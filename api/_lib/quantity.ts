const counters = "인분|개|공기|그릇|컵|조각|잔|봉지|캔|장|알|줄|판|접시|마리|팩|병|스푼|큰술|작은술";
const countWords = "반|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열";
const countedQuantity = new RegExp(
  `(?:${countWords})\\s*(?:${counters})(?![가-힣])`,
);
const halfAfterCounter = new RegExp(`(?:${counters})\\s*반(?![가-힣])`);
const amountWithUnit = new RegExp(`(?:\\d+(?:\\.\\d+)?|\\.\\d+|${countWords})\\s*(${counters})(?![가-힣])`);
const servingUnits = new Set(["인분", "그릇", "접시"]);

export function inputAmount(input: string): { text: string; unit: string } | null {
  const match = amountWithUnit.exec(input);
  return match ? { text: match[0], unit: match[1] } : null;
}

export function inputUnit(input: string): string | null {
  return inputAmount(input)?.unit ?? null;
}

export function sameUnit(a: string, b: string): boolean {
  const first = a.trim().normalize();
  const second = b.trim().normalize();
  return first === second || (servingUnits.has(first) && servingUnits.has(second));
}

export function hasExplicitQuantity(input: string): boolean {
  return /\d/.test(input) || countedQuantity.test(input) || halfAfterCounter.test(input);
}

export function topicParticle(name: string): string {
  const last = name.trim().slice(-1).charCodeAt(0);
  if (!(last >= 0xac00 && last <= 0xd7a3)) return "은(는)";
  return (last - 0xac00) % 28 === 0 ? "는" : "은";
}
