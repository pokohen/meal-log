function nameIndex(input: string, name: string) {
  return input.toLowerCase().indexOf(name.toLowerCase());
}

export function mentionsBrand(input: string, name: string, brand: string) {
  const normalized = brand.trim().toLowerCase();
  const index = nameIndex(input, name);
  const beforeName = index === -1 ? input : input.slice(0, index);
  return normalized !== "" && !name.toLowerCase().includes(normalized)
    && beforeName.toLowerCase().includes(normalized);
}

export function recoverBrand(input: string, name: string, knownBrands: readonly string[]) {
  const index = nameIndex(input, name);
  const prefix = index === -1 ? "" : input.slice(0, index).trim();
  if (prefix.length >= 2 && prefix.length <= 20 && !/\p{Nd}/u.test(prefix)
    && !name.toLowerCase().includes(prefix.toLowerCase())) {
    return prefix;
  }

  return knownBrands.find((brand) => mentionsBrand(input, name, brand)) ?? null;
}

export function buildFallbackSplitItem(input: string, knownBrands: readonly string[] = []) {
  const text = input.trim();
  const normalized = text.toLowerCase();
  const brands = [...knownBrands].sort((a, b) => b.length - a.length);
  const brand = brands.find((candidate) => candidate.length > 0
    && normalized.startsWith(candidate.toLowerCase())
    && /^\s/u.test(text.slice(candidate.length))) ?? null;
  const name = brand === null ? text : text.slice(brand.length).trimStart();
  return { input, name, brand, quantity: 1, explicitGrams: null };
}
