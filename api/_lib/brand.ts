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
