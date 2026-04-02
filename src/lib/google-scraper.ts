import * as cheerio from "cheerio";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { MAX_PAGE_COUNT } from "@/lib/constants";
import {
  buildLeadId,
  dedupeLeads,
  extractPhone,
  inferLeadStatus,
} from "@/lib/lead-utils";
import { Lead } from "@/lib/types";
import { compactWhitespace, trimToNull } from "@/lib/utils";

type SearchLeadParams = {
  niche: string;
  region: string;
  pagesRequested: number;
};

type RawLead = Omit<Lead, "id" | "status">;

const GOOGLE_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
  "accept-language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
};

const BROWSER_CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
];

const DETAIL_ENRICH_LIMIT = 8;

const ADDRESS_HINT_REGEX =
  /\b(rua|r\.|avenida|av\.|travessa|tv\.|alameda|rodovia|rod\.|estrada|est\.|pra[çc]a|praca|largo|quadra|qd\.|lote|lt\.|numero|nº|cep|centro|bairro|jardim|vila|residencial|conjunto|bloco|planta)\b/i;

const NON_ADDRESS_HINT_REGEX =
  /\b(mais de|ano no mercado|anos no mercado|est[áa] aberto|aberto agora|fechado|fecha|abre|retirada|entrega|avalia[cç][aã]o|estrelas?|classifica[cç][aã]o|coment[áa]rios?|orcamento|orçamento|cotacao|cotação)\b/i;

export function isLikelyAddress(value: string | null | undefined) {
  const line = trimToNull(value);
  if (!line) return false;

  const normalized = line.toLowerCase();

  if (NON_ADDRESS_HINT_REGEX.test(normalized)) {
    return false;
  }

  if (ADDRESS_HINT_REGEX.test(normalized)) {
    return true;
  }

  return (
    normalized.includes(" - ") &&
    (normalized.includes(",") ||
      /\b[a-z]{2}\b/i.test(normalized) ||
      /\d/.test(normalized))
  );
}

function parseAddress(detailLines: string[]) {
  return trimToNull(detailLines.find((line) => isLikelyAddress(line)) ?? null);
}

function parseLocalResults(html: string) {
  const $ = cheerio.load(html);
  const leads: RawLead[] = [];

  $(".VkpGBb").each((_, element) => {
    const card = $(element);
    const details = card.find(".rllt__details").first();
    const title = compactWhitespace(
      details.find(".dbg0pd, .OSrXXb").first().text(),
    );

    if (!title) return;

    const detailLines = details
      .children("div")
      .map((__, item) => compactWhitespace($(item).text()))
      .get()
      .filter(Boolean);

    const website =
      card.find('a[href^="http"]').last().attr("href") ??
      card.find('a[href^="http"]').first().attr("href") ??
      null;
    const directions =
      card.find('a[href*="/maps/dir/"]').first().attr("href") ?? null;
    const joinedDetails = compactWhitespace(detailLines.join(" | "));

    leads.push({
      name: title,
      phone: extractPhone(joinedDetails),
      email: null,
      website,
      address: parseAddress(detailLines),
      sourceUrl: website ?? directions,
      sourceLabel: "Google Local",
    });
  });

  return leads;
}

function normalizePanelText(input: string) {
  return input
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLabelSuffix(
  value: string | undefined,
  suffixPattern: RegExp,
  emptyMarkers: string[] = [],
) {
  if (!value) return null;
  const cleaned = value.replace(suffixPattern, "").trim();
  if (!cleaned) return null;
  if (emptyMarkers.some((marker) => cleaned.toLowerCase().includes(marker))) {
    return null;
  }
  return cleaned;
}

async function enrichLeadBatchFromPanel(
  query: string,
  leads: RawLead[],
): Promise<RawLead[]> {
  const executablePath = BROWSER_CANDIDATES.find((candidate) => existsSync(candidate));
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: [
      "--disable-blink-features=AutomationControlled",
      "--lang=pt-BR",
      "--no-first-run",
      "--disable-dev-shm-usage",
    ],
  });

  const page = await browser.newPage({
    locale: "pt-BR",
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
  });

  try {
    const url = new URL("https://www.google.com/search");
    url.searchParams.set("q", query);
    url.searchParams.set("hl", "pt-BR");
    url.searchParams.set("gl", "br");
    url.searchParams.set("tbm", "lcl");

    await page.goto(url.toString(), {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });
    await page.waitForSelector(".VkpGBb", { timeout: 8000 });

    const cards = page.locator(".VkpGBb");
    const count = Math.min(await cards.count(), leads.length);
    const enriched: RawLead[] = [];

    for (let index = 0; index < count; index += 1) {
      const card = cards.nth(index);
      await card.locator(".rllt__link").first().click();
      await page.waitForTimeout(1800);

      const infoItems = (
        await page
          .locator(".HIIRYc")
          .evaluateAll((nodes) =>
            nodes
              .map((node) => node.textContent ?? "")
              .filter(Boolean),
          )
      ).map((item) => normalizePanelText(item));

      const panelAddress = stripLabelSuffix(
        infoItems.find((item) => item.toLowerCase().includes("localizacao")),
        /localizacao$/i,
      );
      const panelPhone = stripLabelSuffix(
        infoItems.find((item) =>
          item.toLowerCase().includes("numero de telefone do local"),
        ),
        /numero de telefone do local$/i,
      );
      const panelWebsite = stripLabelSuffix(
        infoItems.find((item) => item.toLowerCase().includes("site do local")),
        /site do local$/i,
        ["adicionar website"],
      );

      enriched.push({
        ...leads[index],
        address: panelAddress ?? leads[index]?.address ?? null,
        phone: panelPhone ?? leads[index]?.phone ?? null,
        website: panelWebsite ?? leads[index]?.website ?? null,
        sourceUrl: panelWebsite ?? leads[index]?.sourceUrl ?? null,
      });
    }

    return enriched;
  } finally {
    await page.close();
    await browser.close();
  }
}

async function fetchGoogleLocalPage(query: string, start: number) {
  const searchUrl = new URL("https://www.google.com/search");
  searchUrl.searchParams.set("q", query);
  searchUrl.searchParams.set("hl", "pt-BR");
  searchUrl.searchParams.set("gl", "br");
  searchUrl.searchParams.set("tbm", "lcl");
  searchUrl.searchParams.set("start", String(start));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(searchUrl.toString(), {
      headers: GOOGLE_HEADERS,
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error("O Google não respondeu com sucesso para essa consulta.");
    }

    const html = await response.text();
    const bodyText = compactWhitespace(cheerio.load(html).text()).toLowerCase();

    if (
      bodyText.includes("tráfego incomum") ||
      bodyText.includes("unusual traffic") ||
      bodyText.includes("captcha")
    ) {
      throw new Error(
        "O Google bloqueou a consulta automatizada nesta tentativa. Tente novamente em alguns minutos.",
      );
    }

    return parseLocalResults(html);
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchGoogleLeads(params: SearchLeadParams) {
  const grantedPages = Math.min(
    Math.max(params.pagesRequested, 1),
    MAX_PAGE_COUNT,
  );
  const query = `${params.niche} ${params.region}`;
  const starts = Array.from({ length: grantedPages }, (_, index) => index * 20);

  const settled = await Promise.allSettled(
    starts.map((start) => fetchGoogleLocalPage(query, start)),
  );

  const successfulPages = settled.filter(
    (result): result is PromiseFulfilledResult<RawLead[]> =>
      result.status === "fulfilled" && result.value.length > 0,
  );

  const rawLeads = successfulPages.flatMap((result) => result.value);

  if (rawLeads.length === 0) {
    const firstError = settled.find(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );

    throw new Error(
      firstError?.reason instanceof Error
        ? firstError.reason.message
        : "Não foi possível obter resultados do Google nesta tentativa.",
    );
  }

  let enrichedLeads = rawLeads;

  if (rawLeads.length > 0) {
    try {
      const enrichedSlice = await enrichLeadBatchFromPanel(
        query,
        rawLeads.slice(0, DETAIL_ENRICH_LIMIT),
      );

      enrichedLeads = [
        ...enrichedSlice,
        ...rawLeads.slice(DETAIL_ENRICH_LIMIT),
      ];
    } catch {
      enrichedLeads = rawLeads;
    }
  }

  const leads = dedupeLeads(
    enrichedLeads.map((lead) => {
      const normalizedLead = {
        id: buildLeadId([
          lead.name,
          lead.phone ?? "",
          lead.email ?? "",
          lead.website ?? "",
        ]),
        ...lead,
      };

      return {
        ...normalizedLead,
        status: inferLeadStatus(normalizedLead),
      } satisfies Lead;
    }),
  );

  return {
    leads,
    grantedPages,
    query,
    note: [
      grantedPages < params.pagesRequested
        ? "Seu plano atual limita a busca gratuita a 3 páginas."
        : null,
      successfulPages.length < grantedPages
        ? `A busca retornou resultados parciais: ${successfulPages.length} de ${grantedPages} página(s) responderam a tempo.`
        : null,
      enrichedLeads.some((lead) => lead.phone || lead.website)
        ? `Os primeiros ${Math.min(DETAIL_ENRICH_LIMIT, enrichedLeads.length)} resultados foram enriquecidos com dados do painel do Google.`
        : null,
    ]
      .filter(Boolean)
      .join(" "),
  };
}
