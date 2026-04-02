import { describe, expect, it } from "vitest";
import { generateCsv, generateXlsx } from "@/lib/export";
import { ExportLead } from "@/lib/types";

const leads: ExportLead[] = [
  {
    id: "1",
    name: "Studio Alpha",
    phone: "(11) 99999-8888",
    email: "contato@studioalpha.com",
    website: "https://studioalpha.com",
    address: "Rua Central, 10",
    sourceUrl: "https://studioalpha.com",
    sourceLabel: "Google Search",
    status: "complete",
    filters: [
      {
        niche: "Restaurante",
        region: "Manaus",
        query: "Restaurante Manaus",
      },
      {
        niche: "Almoco",
        region: "Manaus",
        query: "Almoco Manaus",
      },
    ],
  },
];

describe("export", () => {
  it("generates csv buffers with utf-8 bom", () => {
    const csv = generateCsv(leads);
    expect(csv.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(csv.toString("utf-8")).toContain("Studio Alpha");
    expect(csv.toString("utf-8")).toContain("Restaurante | Almoco");
    expect(csv.toString("utf-8")).toContain("Manaus");
    expect(csv.toString("utf-8")).not.toContain("Consulta");
  });

  it("generates xlsx buffers", () => {
    const xlsx = generateXlsx(leads);
    expect(Buffer.isBuffer(xlsx)).toBe(true);
    expect(xlsx.length).toBeGreaterThan(100);
  });
});
