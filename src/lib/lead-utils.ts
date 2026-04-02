import { createHash } from "node:crypto";
import { Lead } from "@/lib/types";
import { compactWhitespace, trimToNull } from "@/lib/utils";

const EMAIL_REGEX = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_REGEX =
  /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9?\d{4})[-\s]?\d{4}/;

export function extractEmail(text: string) {
  const match = text.match(EMAIL_REGEX);
  return trimToNull(match?.[0] ?? null);
}

export function extractPhone(text: string) {
  const match = text.match(PHONE_REGEX);
  return trimToNull(match?.[0] ?? null);
}

export function hasUsablePhone(phone: string | null) {
  if (!phone) return false;

  const normalized = compactWhitespace(phone);
  if (!normalized) return false;

  return PHONE_REGEX.test(normalized);
}

export function normalizeWebsite(url: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

export function inferLeadStatus(lead: Omit<Lead, "status">): Lead["status"] {
  return hasUsablePhone(lead.phone) || lead.email ? "complete" : "partial";
}

function dedupeKey(lead: Lead) {
  const website = normalizeWebsite(lead.website);
  const phone = hasUsablePhone(lead.phone) ? lead.phone?.replace(/\D/g, "") ?? "" : "";
  const name = compactWhitespace(lead.name).toLowerCase();
  const address = compactWhitespace(lead.address ?? "").toLowerCase();

  if (website) {
    return `${name}|site|${website}`;
  }

  if (phone) {
    return `${name}|phone|${phone}`;
  }

  return `${name}|${address}`;
}

export function buildLeadId(parts: string[]) {
  return createHash("sha1").update(parts.join("|")).digest("hex").slice(0, 16);
}

export function dedupeLeads(leads: Lead[]) {
  const seen = new Map<string, Lead>();

  for (const lead of leads) {
    const key = dedupeKey(lead);
    const current = seen.get(key);

    if (!current) {
      seen.set(key, lead);
      continue;
    }

    const currentScore =
      Number(hasUsablePhone(current.phone)) +
      Number(Boolean(current.email)) +
      Number(Boolean(current.website)) +
      Number(Boolean(current.address));
    const nextScore =
      Number(hasUsablePhone(lead.phone)) +
      Number(Boolean(lead.email)) +
      Number(Boolean(lead.website)) +
      Number(Boolean(lead.address));

    if (nextScore > currentScore) {
      seen.set(key, lead);
    }
  }

  return [...seen.values()];
}
