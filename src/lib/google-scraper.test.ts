import { describe, expect, it } from "vitest";
import { isLikelyAddress } from "@/lib/google-scraper";

describe("google-scraper address parsing", () => {
  it("rejects business-description lines as addresses", () => {
    expect(isLikelyAddress("Mais de 3 anos no mercado · Piraquara - PR")).toBe(
      false,
    );
    expect(isLikelyAddress("Mais de 5 anos no mercado · Piraquara - PR")).toBe(
      false,
    );
  });

  it("keeps actual addresses", () => {
    expect(
      isLikelyAddress("R. Elvira Lorusso do Nascimento, 490 - Planta Araçatuba, Piraquara - PR"),
    ).toBe(true);
    expect(
      isLikelyAddress("Av. Getulio Vargas, 160 C - Centro, Piraquara - PR"),
    ).toBe(true);
  });
});
