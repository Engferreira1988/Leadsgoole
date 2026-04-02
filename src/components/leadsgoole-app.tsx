"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { DEFAULT_PAGE_COUNT, MAX_PAGE_COUNT } from "@/lib/constants";
import { hasUsablePhone } from "@/lib/lead-utils";
import { ExportLead, Lead, LeadFilterContext, SearchResponse } from "@/lib/types";
import heroImage from "../../img1.png";

type ToastState = {
  tone: "success" | "error" | "info";
  message: string;
};

export function LeadsGooleApp() {
  const [niche, setNiche] = useState("");
  const [region, setRegion] = useState("");
  const [pages, setPages] = useState(DEFAULT_PAGE_COUNT);
  const [activeSearch, setActiveSearch] = useState<{
    niche: string;
    region: string;
  } | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [hiddenLeadIds, setHiddenLeadIds] = useState<string[]>([]);
  const [exportQueue, setExportQueue] = useState<ExportLead[]>([]);
  const [meta, setMeta] = useState<SearchResponse["meta"] | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!toast) return;

    const timeout = window.setTimeout(() => {
      setToast(null);
    }, 3000);

    return () => window.clearTimeout(timeout);
  }, [toast]);

  function showToast(message: string, tone: ToastState["tone"] = "info") {
    setToast({ message, tone });
  }

  const visibleLeads = useMemo(
    () =>
      leads.filter(
        (lead) => hasUsablePhone(lead.phone) && !hiddenLeadIds.includes(lead.id),
      ),
    [hiddenLeadIds, leads],
  );

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setToast(null);

    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ niche, region, pages }),
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error ?? "Não foi possível buscar os leads.");
      }

      const loadedLeads = payload.leads as Lead[];
      const withContact = loadedLeads.filter((lead) => hasUsablePhone(lead.phone));

      setLeads(loadedLeads);
      setHiddenLeadIds([]);
      setActiveSearch({ niche, region });
      setMeta(payload.meta as SearchResponse["meta"]);

      if (withContact.length === 0) {
        showToast(
          "A busca terminou, mas nenhum lead com telefone foi encontrado.",
          "info",
        );
      } else {
        showToast(
          `${withContact.length} lead${withContact.length > 1 ? "s" : ""} com contato carregado${withContact.length > 1 ? "s" : ""}.`,
          "success",
        );
      }
    } catch (searchError) {
      showToast(
        searchError instanceof Error
          ? searchError.message
          : "Não foi possível buscar os leads.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleExport(format: "csv" | "xlsx") {
    setToast(null);

    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format, leads: exportQueue }),
      });

      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error ?? "Falha ao exportar.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `leadsgoole-export.${format}`;
      link.click();
      URL.revokeObjectURL(url);

      showToast(
        `Planilha em ${format.toUpperCase()} gerada com ${exportQueue.length} lead${exportQueue.length > 1 ? "s" : ""}.`,
        "success",
      );
    } catch (exportError) {
      showToast(
        exportError instanceof Error
          ? exportError.message
          : "Falha ao exportar os leads.",
        "error",
      );
    }
  }

  function removeLead(id: string) {
    setHiddenLeadIds((current) => [...current, id]);
    showToast("Lead removido da visualização atual.", "info");
  }

  function addVisibleLeadsToExportQueue() {
    if (visibleLeads.length === 0) {
      showToast("Nenhum lead visivel para adicionar a lista de exportacao.", "info");
      return;
    }

    const filter = buildFilterContext({
      niche: activeSearch?.niche ?? niche,
      region: activeSearch?.region ?? region,
      meta,
    });
    let addedCount = 0;
    let mergedCount = 0;

    setExportQueue((current) => {
      const nextQueue = [...current];
      const indexByKey = new Map(
        current.map((lead, index) => [buildExportQueueKey(lead), index]),
      );

      for (const lead of visibleLeads) {
        const key = buildExportQueueKey(lead);
        const existingIndex = indexByKey.get(key);

        if (existingIndex === undefined) {
          nextQueue.push({ ...lead, filters: [filter] });
          indexByKey.set(key, nextQueue.length - 1);
          addedCount += 1;
          continue;
        }

        const currentLead = nextQueue[existingIndex];
        const mergedFilters = mergeFilters(currentLead.filters, filter);

        if (mergedFilters.length !== currentLead.filters.length) {
          nextQueue[existingIndex] = {
            ...preferLeadDetails(currentLead, lead),
            filters: mergedFilters,
          };
          mergedCount += 1;
        }
      }

      return nextQueue;
    });

    showToast(
      addedCount > 0 || mergedCount > 0
        ? `${addedCount} lead${addedCount !== 1 ? "s" : ""} adicionado${addedCount !== 1 ? "s" : ""} e ${mergedCount} atualizado${mergedCount !== 1 ? "s" : ""} na lista de exportacao.`
        : "Os leads visiveis ja estavam na lista de exportacao para essa busca.",
      addedCount > 0 ? "success" : "info",
    );
  }

  function clearExportQueue() {
    setExportQueue([]);
    showToast("Lista de exportacao limpa.", "info");
  }

  function clearSearch() {
    setNiche("");
    setRegion("");
    setPages(DEFAULT_PAGE_COUNT);
    setLeads([]);
    setHiddenLeadIds([]);
    setMeta(null);
    setActiveSearch(null);
    showToast("Busca atual limpa.", "info");
  }

  function openExportPreview() {
    if (exportQueue.length === 0) {
      showToast("Adicione leads na lista antes de abrir a previa.", "info");
      return;
    }

    try {
      window.sessionStorage.setItem(
        "leadsgoole-export-preview",
        JSON.stringify(exportQueue),
      );
    } catch {
      showToast("Nao foi possivel preparar a previa da exportacao.", "error");
      return;
    }

    const previewWindow = window.open("/export-preview", "_blank");

    if (!previewWindow) {
      showToast("Nao foi possivel abrir a previa em nova aba.", "error");
    }
  }

  return (
    <main className="hero-grid min-h-screen overflow-hidden px-4 py-6 text-[#20150f] sm:px-6 lg:px-10">
      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
          <span
            className={`inline-flex max-w-3xl rounded-full border px-5 py-3 text-sm font-semibold shadow-lg backdrop-blur-md ${
              toast.tone === "error"
                ? "border-[rgba(165,54,31,0.18)] bg-[rgba(255,237,234,0.96)] text-[var(--danger)]"
                : toast.tone === "success"
                  ? "border-[rgba(31,122,87,0.18)] bg-[rgba(232,248,241,0.96)] text-[var(--success)]"
                  : "border-[rgba(187,77,0,0.18)] bg-[rgba(255,248,240,0.96)] text-[var(--accent-strong)]"
            }`}
          >
            {toast.message}
          </span>
        </div>
      ) : null}

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <section className="glass-panel fade-up grid items-start gap-8 rounded-[32px] px-6 py-8 sm:px-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(320px,1.05fr)]">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/70 px-3 py-1 text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
              <SparkIcon className="h-4 w-4" />
              Prospecção local inteligente personalizada
            </span>
            <div className="space-y-3">
              <h1 className="hero-title section-title max-w-2xl text-4xl leading-tight font-semibold tracking-[-0.03em] sm:text-5xl xl:text-[4.25rem]">
                Busque empresas no Google, filtre os contatos e exporte sua base.
              </h1>
              <p className="max-w-2xl text-justify text-base leading-7 text-[#5f4739] sm:text-lg lg:hidden">
                Informe um nicho, uma região e quantas páginas deseja analisar.
                O app reúne os resultados, prioriza leads com telefone e deixa a
                revisão pronta para exportação.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard
                label="Busca aberta"
                value="1 a 10 páginas"
                icon={<SearchIcon className="h-5 w-5" />}
              />
              <StatCard
                label="Exportação"
                value="CSV + XLSX"
                icon={<SheetIcon className="h-5 w-5" />}
              />
              <StatCard
                label="Filtro"
                value="Só com telefone"
                icon={<PhoneIcon className="h-5 w-5" />}
              />
            </div>
            <a
              className="group flex max-w-xl items-start gap-4 rounded-[28px] border border-[rgba(31,122,87,0.18)] bg-[linear-gradient(135deg,rgba(231,252,243,0.98),rgba(255,255,255,0.92))] px-5 py-5 text-left shadow-[0_18px_40px_rgba(31,122,87,0.12)] transition hover:-translate-y-0.5 hover:shadow-[0_24px_48px_rgba(31,122,87,0.18)]"
              href="https://wa.me/5541991982106?text=Olá!%20Quero%20uma%20solução%20personalizada%20para%20geração%20de%20leads."
              rel="noreferrer"
              target="_blank"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[rgba(31,122,87,0.12)] text-[var(--success)]">
                <WhatsAppIcon className="h-6 w-6" />
              </span>
              <span className="space-y-1">
                <span className="block text-sm font-semibold uppercase tracking-[0.18em] text-[var(--success)]">
                  Solução personalizada
                </span>
                <span className="block text-2xl font-semibold text-[#20150f]">
                  Fale com a Agile Dev no WhatsApp
                </span>
                <span className="block text-sm leading-6 text-[#4d5a53]">
                  Soluções de captação de leads personalizada para seu negócio.
                </span>
                <span className="inline-flex items-center gap-2 pt-1 text-sm font-semibold text-[var(--success)]">
                  Entrar em contato
                  <ArrowUpRightIcon className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </span>
            </a>
          </div>

          <div className="flex w-full flex-col gap-4 self-start">
          <div className="relative mx-auto flex w-full max-w-2xl self-start justify-center lg:justify-end">
            <div className="relative w-full overflow-hidden rounded-[32px] border border-[var(--line)] bg-white/70 p-3 shadow-[0_24px_60px_rgba(95,71,57,0.14)]">
              <div className="absolute inset-x-10 top-0 h-24 rounded-full bg-[rgba(216,120,67,0.12)] blur-3xl" />
              <div className="relative z-10 min-h-[340px] overflow-hidden rounded-[24px] sm:min-h-[420px] lg:min-h-[540px]">
                <Image
                  src={heroImage}
                  alt="Painel ilustrativo da plataforma LeadsGoole"
                  className="object-cover object-center"
                  fill
                  priority
                  sizes="(max-width: 1023px) 100vw, 50vw"
                />
              </div>
            </div>
          </div>
            <p className="hidden max-w-2xl text-justify text-base leading-7 text-[#5f4739] sm:text-lg lg:block">
              Informe um nicho, uma região e quantas páginas deseja analisar. O
              app reúne os resultados, prioriza leads com telefone e deixa a
              revisão pronta para exportação.
            </p>
            <div className="pulse-cta hidden max-w-2xl items-center justify-center rounded-[24px] border border-[rgba(187,77,0,0.2)] bg-[linear-gradient(135deg,rgba(255,244,233,0.96),rgba(255,255,255,0.92))] px-5 py-4 text-center shadow-[0_16px_34px_rgba(187,77,0,0.12)] lg:flex">
              <span className="text-lg font-semibold tracking-[0.06em] text-[var(--accent-strong)] sm:text-xl">
                Solução 100% grátis
              </span>
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[0.58fr_1.42fr]">
          <div className="glass-panel fade-up rounded-[32px] p-6 sm:p-8">
            <div className="mb-6">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
                Buscar leads
              </p>
              <h2 className="section-title mt-2 text-3xl font-semibold">
                Monte sua consulta local
              </h2>
            </div>

            <form className="space-y-5" onSubmit={handleSearch}>
              <Field
                label="Nicho comercial"
                value={niche}
                onChange={setNiche}
                placeholder="Ex.: Barbearia"
              />
              <Field
                label="Região"
                value={region}
                onChange={setRegion}
                placeholder="Ex.: Manaus"
              />

              <label className="block space-y-2 text-sm font-medium">
                <span>Páginas de busca</span>
                <div className="input-shell rounded-2xl px-4 py-3">
                  <select
                    className="w-full bg-transparent outline-none"
                    value={pages}
                    onChange={(event) => setPages(Number(event.target.value))}
                  >
                    {Array.from({ length: MAX_PAGE_COUNT }, (_, index) => index + 1).map(
                      (value) => (
                        <option key={value} value={value}>
                          {value} página{value > 1 ? "s" : ""}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </label>

              <button
                className="w-full rounded-full bg-[#20150f] px-5 py-4 text-base font-semibold text-white transition hover:bg-black disabled:opacity-60"
                type="submit"
                disabled={loading}
              >
                {loading ? "Buscando no Google..." : "Buscar leads"}
              </button>
              <button
                className="w-full rounded-full border border-[var(--line)] bg-white/80 px-5 py-4 text-base font-semibold transition hover:bg-white disabled:opacity-60"
                type="button"
                disabled={!niche && !region && leads.length === 0 && !meta}
                onClick={clearSearch}
              >
                Limpar busca
              </button>
            </form>

            {meta ? (
              <div className="mt-6 rounded-[24px] border border-[var(--line)] bg-white/70 p-5 text-sm leading-6 text-[#5d4536]">
                <p>
                  Consulta: <strong>{meta.query}</strong>
                </p>
                <p>
                  Páginas processadas: <strong>{meta.grantedPages}</strong>
                </p>
                {meta.note ? (
                  <p className="mt-2 text-[var(--accent-strong)]">{meta.note}</p>
                ) : null}
              </div>
            ) : null}
          </div>

          <section className="glass-panel fade-up rounded-[32px] p-6 sm:p-8">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
                  Resultados
                </p>
                <h2 className="section-title mt-2 text-3xl font-semibold">
                  Revise e limpe sua base antes de exportar
                </h2>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  className="rounded-full border border-[var(--line)] bg-white/80 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                  type="button"
                  disabled={visibleLeads.length === 0}
                  onClick={addVisibleLeadsToExportQueue}
                >
                  <span className="inline-flex items-center gap-2">
                    <PlusIcon className="h-4 w-4" />
                    Add lista ({exportQueue.length})
                  </span>
                </button>
                <button
                  className="rounded-full border border-[var(--line)] bg-white/80 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                  type="button"
                  disabled={exportQueue.length === 0}
                  onClick={openExportPreview}
                >
                  <span className="inline-flex items-center gap-2">
                    <EyeIcon className="h-4 w-4" />
                    Previa exportacao
                  </span>
                </button>
                <button
                  className="rounded-full border border-[var(--line)] bg-white/80 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                  type="button"
                  disabled={exportQueue.length === 0}
                  onClick={() => void handleExport("csv")}
                >
                  <span className="inline-flex items-center gap-2">
                    <SheetIcon className="h-4 w-4" />
                    Exportar CSV
                  </span>
                </button>
                <button
                  className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--accent-strong)] disabled:opacity-50"
                  type="button"
                  disabled={exportQueue.length === 0}
                  onClick={() => void handleExport("xlsx")}
                >
                  <span className="inline-flex items-center gap-2">
                    <SheetIcon className="h-4 w-4" />
                    Exportar XLSX
                  </span>
                </button>
                <button
                  className="rounded-full border border-[rgba(165,54,31,0.18)] bg-[rgba(255,237,234,0.9)] px-4 py-2 text-sm font-semibold text-[var(--danger)] transition hover:bg-[rgba(255,228,223,1)] disabled:opacity-50"
                  type="button"
                  disabled={exportQueue.length === 0}
                  onClick={clearExportQueue}
                >
                  <span className="inline-flex items-center gap-2">
                    <TrashIcon className="h-4 w-4" />
                    Limpar lista
                  </span>
                </button>
              </div>
            </div>

            <div className="mb-5 grid gap-3 sm:grid-cols-4">
              <MiniStat label="Leads visíveis" value={String(visibleLeads.length)} />
              <MiniStat label="Excluídos" value={String(hiddenLeadIds.length)} />
              <MiniStat label="Com contato" value={String(visibleLeads.length)} />
              <MiniStat label="Lista oculta" value={String(exportQueue.length)} />
            </div>

            <div className="mb-5 rounded-[24px] border border-[var(--line)] bg-white/70 p-5 text-sm leading-6 text-[#5d4536]">
              <p>
                A lista de exportacao acumula os leads que voce aprovar em varias
                buscas. Exclua o que nao interessa da consulta atual, clique em
                <strong> Add lista </strong> e exporte tudo quando terminar.
              </p>
              {exportQueue.length > 0 ? (
                <p className="mt-2 text-[var(--accent-strong)]">
                  {exportQueue.length} contato{exportQueue.length > 1 ? "s" : ""} pronto
                  {exportQueue.length > 1 ? "s" : ""} para exportacao.
                </p>
              ) : null}
            </div>

            {visibleLeads.length === 0 ? (
              <div className="rounded-[28px] border border-dashed border-[var(--line)] bg-white/60 px-6 py-16 text-center text-[#745849]">
                <p className="section-title text-2xl">Nenhum lead carregado ainda</p>
                <p className="mx-auto mt-3 max-w-lg text-sm leading-6">
                  Faça uma busca para preencher a lista. Só mostramos leads com
                  telefone para manter a base mais útil.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[28px] border border-[var(--line)] bg-white/75">
                <div className="max-h-[680px] overflow-auto">
                  <table className="min-w-full border-separate border-spacing-0">
                    <thead className="sticky top-0 bg-[#fff4ea] text-left text-sm">
                      <tr className="text-[#6f4d38]">
                        <th className="px-4 py-4 font-semibold">Empresa</th>
                        <th className="px-4 py-4 font-semibold">Telefone</th>
                        <th className="px-4 py-4 font-semibold">Endereço</th>
                        <th className="px-4 py-4 font-semibold">Ver no Google</th>
                        <th className="px-4 py-4 font-semibold">Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleLeads.map((lead) => (
                        <tr
                          key={lead.id}
                          className="border-t border-[var(--line)] align-top"
                        >
                          <td className="px-4 py-4">
                            <p className="font-semibold">{lead.name}</p>
                          </td>
                          <td className="px-4 py-4 text-sm whitespace-nowrap text-[#5d4536]">
                            {lead.phone ?? "Não encontrado"}
                          </td>
                          <td className="px-4 py-4 text-sm text-[#5d4536]">
                            {formatLeadAddress(lead.address)}
                          </td>
                          <td className="px-4 py-4">
                            <a
                              className="inline-flex rounded-full border border-[var(--line)] bg-white/80 px-4 py-2 text-sm font-semibold text-[var(--accent-strong)] transition hover:bg-white"
                              href={buildGoogleMapsUrl(lead)}
                              rel="noreferrer"
                              target="_blank"
                            >
                              Abrir mapa
                            </a>
                          </td>
                          <td className="px-4 py-4">
                            <button
                              className="rounded-full border border-[rgba(165,54,31,0.18)] bg-[rgba(255,237,234,0.9)] px-4 py-2 text-sm font-semibold text-[var(--danger)] transition hover:bg-[rgba(255,228,223,1)]"
                              type="button"
                              onClick={() => removeLead(lead.id)}
                            >
                              Excluir
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </section>
      </div>
    </main>
  );
}

function buildFilterContext({
  niche,
  region,
  meta,
}: {
  niche: string;
  region: string;
  meta: SearchResponse["meta"] | null;
}): LeadFilterContext {
  return {
    niche: niche.trim(),
    region: region.trim(),
    query: meta?.query?.trim() || `${niche.trim()} ${region.trim()}`.trim(),
  };
}

function buildExportQueueKey(lead: Pick<Lead, "id" | "name" | "phone" | "address">) {
  return [
    lead.id,
    lead.name.trim().toLowerCase(),
    (lead.phone ?? "").replace(/\D/g, ""),
    (lead.address ?? "").trim().toLowerCase(),
  ].join("|");
}

function mergeFilters(
  currentFilters: LeadFilterContext[],
  nextFilter: LeadFilterContext,
) {
  const hasFilter = currentFilters.some(
    (filter) =>
      filter.niche === nextFilter.niche &&
      filter.region === nextFilter.region &&
      filter.query === nextFilter.query,
  );

  return hasFilter ? currentFilters : [...currentFilters, nextFilter];
}

function preferLeadDetails(currentLead: Lead, nextLead: Lead): Lead {
  return {
    ...currentLead,
    phone: currentLead.phone ?? nextLead.phone,
    email: currentLead.email ?? nextLead.email,
    website: currentLead.website ?? nextLead.website,
    address: currentLead.address ?? nextLead.address,
    sourceUrl: currentLead.sourceUrl ?? nextLead.sourceUrl,
  };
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

function buildGoogleMapsUrl(lead: Lead) {
  const query = encodeURIComponent(
    lead.address ? `${lead.name}, ${lead.address}` : lead.name,
  );

  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-[22px] border border-[var(--line)] bg-white/75 px-4 py-4 text-center">
      {icon ? (
        <div className="mb-3 inline-flex rounded-full bg-[#fff4ea] p-2 text-[var(--accent-strong)]">
          {icon}
        </div>
      ) : null}
      <p className="text-sm uppercase tracking-[0.18em] text-[#8a6348]">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] border border-[var(--line)] bg-[#fff8f3] p-4">
      <p className="text-xs uppercase tracking-[0.16em] text-[#90674a]">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function Field({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>{label}</span>
      <div className="input-shell rounded-2xl px-4 py-3">
        <input
          className="w-full bg-transparent outline-none"
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </label>
  );
}

function SparkIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3z" />
    </svg>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </svg>
  );
}

function SheetIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5A1.5 1.5 0 0 1 7.5 3.5z" />
      <path d="M14 3.5V8h4" />
      <path d="M9 12h6M9 16h6" />
    </svg>
  );
}

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path d="M7.5 4.5h2.2l1.2 4-1.6 1.6a13 13 0 0 0 4.7 4.7l1.6-1.6 4 1.2v2.2c0 .8-.6 1.4-1.4 1.5A14.8 14.8 0 0 1 4.5 5.9c.1-.8.7-1.4 1.5-1.4z" />
    </svg>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function EyeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path d="M4 7h16" />
      <path d="M9 7V4.8c0-.7.6-1.3 1.3-1.3h3.4c.7 0 1.3.6 1.3 1.3V7" />
      <path d="M6.5 7l.9 12a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12" />
      <path d="M10 11.2v5.6M14 11.2v5.6" />
    </svg>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M19.1 4.9A9.84 9.84 0 0 0 12.02 2C6.6 2 2.2 6.4 2.2 11.82c0 1.73.45 3.43 1.3 4.93L2 22l5.4-1.42a9.8 9.8 0 0 0 4.62 1.18h.01c5.42 0 9.82-4.4 9.82-9.82 0-2.62-1.02-5.08-2.75-6.82ZM12.03 20.1h-.01a8.15 8.15 0 0 1-4.15-1.13l-.3-.18-3.2.84.85-3.12-.2-.32a8.14 8.14 0 0 1-1.25-4.37c0-4.5 3.67-8.16 8.18-8.16 2.18 0 4.23.85 5.77 2.4a8.1 8.1 0 0 1 2.39 5.76c0 4.5-3.66 8.17-8.17 8.17Zm4.48-6.1c-.25-.13-1.47-.72-1.7-.8-.23-.09-.4-.13-.57.12-.17.25-.66.8-.8.95-.15.17-.3.18-.56.06-.25-.13-1.07-.4-2.03-1.28a7.58 7.58 0 0 1-1.4-1.75c-.15-.25-.02-.39.11-.51.11-.11.25-.3.37-.45.12-.15.16-.25.24-.42.08-.17.04-.31-.02-.45-.07-.13-.57-1.36-.78-1.86-.2-.49-.41-.42-.57-.42h-.49c-.17 0-.45.06-.68.31-.23.25-.88.86-.88 2.1 0 1.23.9 2.42 1.03 2.59.12.17 1.76 2.7 4.26 3.79.6.26 1.07.42 1.43.54.6.2 1.15.17 1.58.1.48-.08 1.47-.6 1.67-1.18.2-.58.2-1.08.14-1.18-.05-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}

function ArrowUpRightIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}
