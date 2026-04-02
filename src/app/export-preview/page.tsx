"use client";

import { useEffect, useMemo, useState } from "react";
import { ExportLead } from "@/lib/types";

const STORAGE_KEY = "leadsgoole-export-preview";

export default function ExportPreviewPage() {
  const [leads, setLeads] = useState<ExportLead[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setLoaded(true);
        return;
      }

      const parsed = JSON.parse(raw) as ExportLead[];
      setLeads(Array.isArray(parsed) ? parsed : []);
    } catch {
      setLeads([]);
    } finally {
      setLoaded(true);
    }
  }, []);

  const totalFilters = useMemo(
    () => leads.reduce((sum, lead) => sum + lead.filters.length, 0),
    [leads],
  );

  return (
    <main className="hero-grid min-h-screen px-4 py-6 text-[#20150f] sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <section className="glass-panel rounded-[32px] px-6 py-8 sm:px-10">
          <span className="inline-flex rounded-full border border-[var(--line)] bg-white/70 px-3 py-1 text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
            Prévia da exportação
          </span>
          <h1 className="section-title mt-4 text-4xl leading-tight font-semibold sm:text-5xl">
            Confira exatamente o que vai para a planilha
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-7 text-[#5f4739] sm:text-lg">
            Esta tela mostra a lista oculta pronta para exportação, incluindo os
            filtros que originaram cada lead.
          </p>
        </section>

        <section className="glass-panel rounded-[32px] p-6 sm:p-8">
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <MiniStat label="Leads" value={String(leads.length)} />
            <MiniStat label="Filtros somados" value={String(totalFilters)} />
            <MiniStat
              label="Status"
              value={!loaded ? "Carregando" : leads.length > 0 ? "Pronto" : "Vazio"}
            />
          </div>

          {!loaded ? (
            <EmptyState
              title="Carregando a prévia"
              description="Estamos preparando os dados da lista oculta nesta aba."
            />
          ) : leads.length === 0 ? (
            <EmptyState
              title="Nenhum lead na prévia"
              description="Abra esta página pelo botão de prévia depois de adicionar leads à lista de exportação."
            />
          ) : (
            <div className="overflow-hidden rounded-[28px] border border-[var(--line)] bg-white/80">
              <div className="max-h-[720px] overflow-auto">
                <table className="min-w-full border-separate border-spacing-0">
                  <thead className="sticky top-0 bg-[#fff4ea] text-left text-sm">
                    <tr className="text-[#6f4d38]">
                      <th className="px-4 py-4 font-semibold">Empresa</th>
                      <th className="px-4 py-4 font-semibold">Telefone</th>
                      <th className="px-4 py-4 font-semibold">Endereço</th>
                      <th className="px-4 py-4 font-semibold">Nicho</th>
                      <th className="px-4 py-4 font-semibold">Região</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((lead) => (
                      <tr
                        key={lead.id}
                        className="border-t border-[var(--line)] align-top"
                      >
                        <td className="px-4 py-4 font-semibold">{lead.name}</td>
                        <td className="px-4 py-4 text-sm whitespace-nowrap text-[#5d4536]">
                          {lead.phone ?? "Não encontrado"}
                        </td>
                        <td className="px-4 py-4 text-sm text-[#5d4536]">
                          {formatLeadAddress(lead.address)}
                        </td>
                        <td className="px-4 py-4 text-sm text-[#5d4536]">
                          {uniqueValues(lead.filters.map((filter) => filter.niche))}
                        </td>
                        <td className="px-4 py-4 text-sm text-[#5d4536]">
                          {uniqueValues(lead.filters.map((filter) => filter.region))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function formatLeadAddress(address: string | null) {
  if (!address) {
    return "Endereço não encontrado";
  }

  const trimmed = address.trim();
  const dashIndex = trimmed.lastIndexOf(" - ");

  if (dashIndex === -1) {
    return trimmed;
  }

  const commaAfterNeighborhood = trimmed.indexOf(",", dashIndex + 3);

  if (commaAfterNeighborhood === -1) {
    return trimmed;
  }

  return trimmed.slice(0, commaAfterNeighborhood);
}

function uniqueValues(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].join(" | ");
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] border border-[var(--line)] bg-[#fff8f3] p-4">
      <p className="text-xs uppercase tracking-[0.16em] text-[#90674a]">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-[28px] border border-dashed border-[var(--line)] bg-white/60 px-6 py-16 text-center text-[#745849]">
      <p className="section-title text-2xl">{title}</p>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-6">{description}</p>
    </div>
  );
}
