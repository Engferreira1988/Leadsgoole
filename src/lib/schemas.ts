import { z } from "zod";
import { DEFAULT_PAGE_COUNT, MAX_PAGE_COUNT } from "@/lib/constants";

export const searchSchema = z.object({
  niche: z.string().trim().min(2, "Informe um nicho válido."),
  region: z.string().trim().min(2, "Informe uma região válida."),
  pages: z.number().int().min(1).max(MAX_PAGE_COUNT).default(DEFAULT_PAGE_COUNT),
});

export const exportLeadSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  website: z.string().nullable(),
  address: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  sourceLabel: z.string(),
  status: z.enum(["complete", "partial"]),
  filters: z
    .array(
      z.object({
        niche: z.string().trim().min(1, "Informe o nicho da busca."),
        region: z.string().trim().min(1, "Informe a regiao da busca."),
        query: z.string().trim().min(1, "Informe a consulta da busca."),
      }),
    )
    .min(1, "Informe ao menos um contexto de busca por lead."),
});

export const exportSchema = z.object({
  format: z.enum(["csv", "xlsx"]),
  leads: z.array(exportLeadSchema).min(1, "Selecione ao menos um lead."),
});

export const emailSchema = z.object({
  email: z.email("Informe um e-mail válido."),
});
