type DictionaryFood = { name: string; aliases: readonly string[] };

const counters = "인분|개|공기|그릇|컵|조각|잔|봉지|캔|장|알|줄|판|접시|마리|팩|병|스푼|큰술|작은술";
const numericQuantity = new RegExp(`\\p{Nd}+(?:[.,]\\p{Nd}+)?(?:\\s*(?:${counters}|kg|ml|g|l)(?![가-힣a-z]))?`, "giu");
const quantitySuffix = new RegExp(
  `(?:조금|(?:반|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)(?:${counters})|(?:${counters})반)$`,
);

export function restoreSplitName(
  { input, name, brand }: { input: string; name: string; brand: string | null },
  dictionary: readonly DictionaryFood[],
): string {
  const food = dictionary.find((food) => food.name === name || food.aliases.includes(name));
  if (!food) return name;

  const text = input.trim();
  const prefix = brand?.trim() ?? "";
  const dish = prefix && text.toLowerCase().startsWith(prefix.toLowerCase())
    ? text.slice(prefix.length)
    : text;

  // Keep word boundaries so adjacent items such as 밥1김치조금 stay separate.
  const words = (dish.replace(numericQuantity, " ").match(/[가-힣]+/gu) ?? []).map((word) => {
    if (word === food.name || food.aliases.includes(word)) return word;
    return word.replace(quantitySuffix, "");
  });
  if (words.some((word) => word === food.name || food.aliases.includes(word))) return name;

  return words.find((word) => word.length > name.length && word.includes(name)) ?? name;
}
