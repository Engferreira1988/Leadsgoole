export function slugify(input: string) {
  return input
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function compactWhitespace(input: string) {
  return input.replace(/\s+/g, " ").trim();
}

export function normalizeEmail(input: string) {
  return compactWhitespace(input).toLowerCase();
}

export function formatCurrencyBRL(valueInCents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valueInCents / 100);
}

export function trimToNull(value?: string | null) {
  if (!value) return null;
  const normalized = compactWhitespace(value);
  return normalized ? normalized : null;
}

export function isValidHttpUrl(value: string) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
