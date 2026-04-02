import { describe, expect, it } from "vitest";
import {
  dedupeLeads,
  extractEmail,
  extractPhone,
  hasUsablePhone,
} from "@/lib/lead-utils";
import { Lead } from "@/lib/types";

describe("lead-utils", () => {
  it("extracts contact data from text", () => {
    expect(extractEmail("Contato contato@barba.com.br agora")).toBe(
      "contato@barba.com.br",
    );
    expect(extractPhone("Fale com a equipe: (92) 9999-1111")).toBe(
      "(92) 9999-1111",
    );
  });

  it("ignores placeholder phone labels", () => {
    expect(hasUsablePhone("Adicionar telefone")).toBe(false);
    expect(hasUsablePhone("(41) 98484-2082")).toBe(true);
  });

  it("dedupes leads keeping the richest record", () => {
    const leads: Lead[] = [
      {
        id: "1",
        name: "Barbearia Centro",
        phone: null,
        email: null,
        website: "https://barbeariacentro.com",
        address: null,
        sourceUrl: "https://barbeariacentro.com",
        sourceLabel: "Google Search",
        status: "partial",
      },
      {
        id: "2",
        name: "Barbearia Centro",
        phone: "(92) 98888-0000",
        email: "oi@barbeariacentro.com",
        website: "https://barbeariacentro.com",
        address: "Centro, Manaus",
        sourceUrl: "https://barbeariacentro.com",
        sourceLabel: "Google Search",
        status: "complete",
      },
    ];

    const deduped = dedupeLeads(leads);
    expect(deduped).toHaveLength(1);
    expect(deduped[0]?.email).toBe("oi@barbeariacentro.com");
  });
});
