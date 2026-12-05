const counters = "인분|개|공기|그릇|컵|조각|잔|봉지|캔|장|알|줄|판|접시|마리|팩|병|스푼|큰술|작은술";
const countedQuantity = new RegExp(
  `(?:반|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\\s*(?:${counters})(?![가-힣])`,
);
const halfAfterCounter = new RegExp(`(?:${counters})\\s*반(?![가-힣])`);

export function hasExplicitQuantity(input: string): boolean {
  return /\d/.test(input) || countedQuantity.test(input) || halfAfterCounter.test(input);
}

export function topicParticle(name: string): string {
  const last = name.trim().slice(-1).charCodeAt(0);
  if (!(last >= 0xac00 && last <= 0xd7a3)) return "은(는)";
  return (last - 0xac00) % 28 === 0 ? "는" : "은";
}
