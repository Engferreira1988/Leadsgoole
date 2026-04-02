import * as XLSX from "xlsx";
import { ExportLead } from "@/lib/types";

function uniqueValues(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].join(" | ");
}

function toRows(leads: ExportLead[]) {
  return leads.map((lead) => ({
    Nome: lead.name,
    Telefone: lead.phone ?? "",
    Endereco: lead.address ?? "",
    Nicho: uniqueValues(lead.filters.map((filter) => filter.niche)),
    Regiao: uniqueValues(lead.filters.map((filter) => filter.region)),
  }));
}

export function generateCsv(leads: ExportLead[]) {
  const worksheet = XLSX.utils.json_to_sheet(toRows(leads));
  const csv = XLSX.utils.sheet_to_csv(worksheet, { FS: ";", RS: "\n" });
  return Buffer.from(`\ufeff${csv}`, "utf-8");
}

export function generateXlsx(leads: ExportLead[]) {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(toRows(leads));
  XLSX.utils.book_append_sheet(workbook, worksheet, "Leads");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}
