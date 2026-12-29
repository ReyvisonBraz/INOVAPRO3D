import { memo, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  PencilLine,
  CheckCircle,
  Trash2,
  Smartphone,
  ImageIcon,
  Calculator,
  Copy,
  FileText,
  Factory,
  Send,
  ExternalLink,
} from "lucide-react";
import { formatBRL } from "../../../lib/pricing";
import type { FirestoreDate, Quote, Ticket, TrashEntry } from "../../../types/domain";
import { AdminEmptyState, AdminMetric, AdminSectionHeader } from "./AdminPrimitives";
import AdminModuleTrash from "./AdminModuleTrash";

type QuotePipelineTab = "ALL" | "SAVED" | "SENT" | "CONVERTED" | "CLOSED";

interface AdminQuotesPanelProps {
  quotes: Quote[];
  onSelectQuote: (q: Quote | Ticket) => void;
  onApproveQuote: (q: Quote | Ticket) => void;
  onDeleteQuote: (type: string, id: string) => void;
  onWhatsApp?: (q: Quote) => void;
  onMarkSent?: (q: Quote) => void;
  onOpenOrder?: (orderId: string) => void;
  isApprovingQuote?: boolean;
  onCreateManual: () => void;
  onEditInCalculator: (q: Quote) => void;
  onDuplicateInCalculator: (q: Quote) => void;
  onPrintClient: (q: Quote) => void;
  onPrintProduction: (q: Quote) => void;
  onPrintClientBatch: (quotes: Quote[]) => void;
  onPrintProductionBatch: (quotes: Quote[]) => void;
  onDeleteQuotes: (quotes: Quote[]) => void;
  trashItems: TrashEntry[];
  trashBlocked?: boolean;
  onRestoreTrash: (entry: TrashEntry) => void;
  onDeleteTrashPermanently: (entry: TrashEntry) => void;
  onEmptyTrash: () => void;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}

const CLOSED_STATUSES = new Set(["REJECTED", "CANCELED", "DISCARDED"]);

const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Guardado", className: "border-amber-400/25 bg-amber-400/10 text-amber-300" },
  IN_REVIEW: { label: "Em análise", className: "border-sky-400/25 bg-sky-400/10 text-sky-300" },
  APPROVED: {
    label: "Aprovado",
    className: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  },
  SENT_TO_CUSTOMER: {
    label: "Enviado",
    className: "border-cyan-400/25 bg-cyan-400/10 text-cyan-300",
  },
  CONVERTED_TO_ORDER: {
    label: "Pedido criado",
    className: "border-blue-400/25 bg-blue-400/10 text-blue-300",
  },
  REJECTED: { label: "Recusado", className: "border-red-400/25 bg-red-400/10 text-red-300" },
  CANCELED: { label: "Cancelado", className: "border-white/15 bg-white/5 text-white/50" },
  DISCARDED: { label: "Descartado", className: "border-white/15 bg-white/5 text-white/50" },
};

function matchesPipelineTab(q: Quote, tab: QuotePipelineTab): boolean {
  if (tab === "ALL") return true;
  const status = q.status || "PENDING";
  if (tab === "CONVERTED") return status === "CONVERTED_TO_ORDER" || Boolean(q.convertedOrderId);
  if (tab === "CLOSED") return CLOSED_STATUSES.has(status);
  if (q.convertedOrderId || status === "CONVERTED_TO_ORDER") return false;
  if (tab === "SENT") return status === "SENT_TO_CUSTOMER" || status === "APPROVED";
  return status === "PENDING" || status === "IN_REVIEW";
}

function getValidityMeta(q: Quote): { label: string; expired: boolean } | null {
  if (!q.validUntil) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(q.validUntil.trim());
  if (!match) return { label: `Val. ${q.validUntil}`, expired: false };
  const [, year, month, day] = match;
  const expiryEnd = new Date(Number(year), Number(month) - 1, Number(day), 23, 59, 59, 999);
  const formatted = `${day}/${month}`;
  const isOpen =
    q.status !== "CONVERTED_TO_ORDER" &&
    !q.convertedOrderId &&
    !CLOSED_STATUSES.has(q.status || "");
  const expired = isOpen && expiryEnd.getTime() < Date.now();
  return {
    label: expired ? `Vencido ${formatted}` : `Válido até ${formatted}`,
    expired,
  };
}

function StatusBadge({ status }: { status?: string }) {
  const s = STATUS_STYLES[status || "PENDING"] || STATUS_STYLES.PENDING;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${s.className}`}
    >
      {s.label}
    </span>
  );
}

function formatDate(date?: FirestoreDate): string {
  if (!date || typeof date.seconds !== "number") return "—";
  return new Date(date.seconds * 1000).toLocaleDateString("pt-BR");
}

function formatPhone(phone?: string): string {
  const d = (phone || "").replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return phone || "";
}

const PIPELINE_TABS: Array<{ id: QuotePipelineTab; label: string }> = [
  { id: "ALL", label: "Todos" },
  { id: "SAVED", label: "Guardados" },
  { id: "SENT", label: "Aguardando resposta" },
  { id: "CONVERTED", label: "Convertidos em pedido" },
  { id: "CLOSED", label: "Encerrados" },
];

const AdminQuotesPanel = memo(function AdminQuotesPanel({
  quotes,
  onSelectQuote,
  onApproveQuote,
  onDeleteQuote,
  onWhatsApp,
  onMarkSent,
  onOpenOrder,
  isApprovingQuote = false,
  onCreateManual,
  onEditInCalculator,
  onDuplicateInCalculator,
  onPrintClient,
  onPrintProduction,
  onPrintClientBatch,
  onPrintProductionBatch,
  onDeleteQuotes,
  trashItems,
  trashBlocked = false,
  onRestoreTrash,
  onDeleteTrashPermanently,
  onEmptyTrash,
  hasMore,
  loadingMore,
  onLoadMore,
}: AdminQuotesPanelProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showTrash, setShowTrash] = useState(false);
  const [pipelineTab, setPipelineTab] = useState<QuotePipelineTab>("ALL");

  const tabCounts = useMemo(() => {
    const counts: Record<QuotePipelineTab, number> = {
      ALL: quotes.length,
      SAVED: 0,
      SENT: 0,
      CONVERTED: 0,
      CLOSED: 0,
    };
    for (const q of quotes) {
      if (matchesPipelineTab(q, "CONVERTED")) counts.CONVERTED += 1;
      else if (matchesPipelineTab(q, "CLOSED")) counts.CLOSED += 1;
      else if (matchesPipelineTab(q, "SENT")) counts.SENT += 1;
      else counts.SAVED += 1;
    }
    return counts;
  }, [quotes]);

  const visibleQuotes = useMemo(
    () => quotes.filter((quote) => matchesPipelineTab(quote, pipelineTab)),
    [quotes, pipelineTab],
  );

  const selectedQuotes = useMemo(
    () => visibleQuotes.filter((quote) => selectedIds.has(quote.id)),
    [visibleQuotes, selectedIds],
  );
  const allSelected =
    visibleQuotes.length > 0 && visibleQuotes.every((quote) => selectedIds.has(quote.id));

  const toggleQuote = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openAmount = useMemo(
    () =>
      quotes
        .filter(
          (quote) =>
            !quote.convertedOrderId &&
            quote.status !== "CONVERTED_TO_ORDER" &&
            !CLOSED_STATUSES.has(quote.status || ""),
        )
        .reduce((sum, quote) => sum + (quote.total || quote.estimatedPrice || 0), 0),
    [quotes],
  );

  return (
    <motion.div
      key="quotes"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      className="space-y-4"
    >
      <AdminSectionHeader
        eyebrow="Vendas"
        title="Orçamentos"
        description="Funil comercial completo: guarde propostas, acompanhe envios e converta aprovações em pedidos."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowTrash((current) => !current)}
              className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${showTrash ? "border-red-400/30 bg-red-500/15 text-red-200" : "border-white/10 bg-white/[0.04] text-white/70 hover:text-white"}`}
            >
              <Trash2 className="h-3.5 w-3.5" /> Lixeira ({trashItems.length})
            </button>
            <button
              onClick={onCreateManual}
              className="h-10 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white transition hover:bg-primary-dark"
            >
              Novo orçamento
            </button>
          </div>
        }
      />
      {showTrash && (
        <AdminModuleTrash
          items={trashItems}
          itemLabel="Orçamentos"
          blocked={trashBlocked}
          onRestore={onRestoreTrash}
          onDeletePermanently={onDeleteTrashPermanently}
          onEmpty={onEmptyTrash}
        />
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminMetric label="Total" value={quotes.length} />
        <AdminMetric
          label="Guardados / análise"
          value={tabCounts.SAVED}
          tone={tabCounts.SAVED ? "warning" : "default"}
        />
        <AdminMetric label="Convertidos" value={tabCounts.CONVERTED} tone="success" />
        <AdminMetric label="Propostas em aberto" value={formatBRL(openAmount)} />
      </div>

      <div
        className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap"
        role="tablist"
        aria-label="Funil de orçamentos"
      >
        {PIPELINE_TABS.map((tab) => {
          const active = pipelineTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setPipelineTab(tab.id);
                setSelectedIds(new Set());
              }}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition ${
                active
                  ? "border-blue-400/40 bg-blue-500/15 text-white"
                  : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/20 hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  active ? "bg-blue-400/20 text-blue-200" : "bg-white/[0.08] text-white/70"
                }`}
              >
                {tabCounts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {selectedQuotes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-400/20 bg-blue-500/[0.08] p-3">
          <span className="mr-auto text-xs font-semibold text-blue-100">
            {selectedQuotes.length}{" "}
            {selectedQuotes.length === 1 ? "orçamento marcado" : "orçamentos marcados"}
          </span>
          <button
            type="button"
            onClick={() => {
              onPrintClientBatch(selectedQuotes);
              setSelectedIds(new Set());
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-white/[0.07] px-3 text-xs font-semibold text-white transition hover:bg-white/[0.13]"
          >
            <FileText className="h-3.5 w-3.5" /> Propostas PDF
          </button>
          <button
            type="button"
            onClick={() => {
              onPrintProductionBatch(selectedQuotes);
              setSelectedIds(new Set());
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-orange-500/15 px-3 text-xs font-semibold text-orange-200 transition hover:bg-orange-500 hover:text-white"
          >
            <Factory className="h-3.5 w-3.5" /> Fichas de produção
          </button>
          <button
            type="button"
            onClick={() => onDeleteQuotes(selectedQuotes)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-red-500/15 px-3 text-xs font-semibold text-red-200 transition hover:bg-red-500 hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" /> Mover para lixeira
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="h-10 rounded-lg px-2 text-xs text-white/60 hover:text-white"
          >
            Limpar
          </button>
        </div>
      )}

      {/* Mobile quote cards */}
      <div className="space-y-3 md:hidden">
        {visibleQuotes.map((q) => {
          const price = q.total || q.estimatedPrice || 0;
          const phoneClean = (q.phone || "").replace(/\D/g, "");
          const validity = getValidityMeta(q);
          const isConverted = q.status === "CONVERTED_TO_ORDER" || Boolean(q.convertedOrderId);
          const isClosed = CLOSED_STATUSES.has(q.status || "");
          const canApprove = !isConverted && !isClosed;
          return (
            <article
              key={q.id}
              className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0e121a] p-4"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
                  {q.imageUrl ? (
                    <img src={q.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon className="h-4 w-4 text-white/30" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{q.fileName}</p>
                  <p className="truncate text-xs text-white/60">
                    {q.userName || "Cliente"} · {formatDate(q.createdAt)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={q.status} />
                    {validity && (
                      <span
                        className={`text-xs font-medium ${
                          validity.expired ? "text-red-300" : "text-white/55"
                        }`}
                      >
                        {validity.label}
                      </span>
                    )}
                  </div>
                </div>
                <p className="shrink-0 font-mono text-sm font-bold text-white">
                  {formatBRL(price)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onSelectQuote(q)}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-500/15 px-3 text-xs font-semibold text-blue-200 transition hover:bg-blue-600 hover:text-white"
                >
                  <PencilLine className="h-3.5 w-3.5" /> Editar
                </button>
                {canApprove && (
                  <button
                    type="button"
                    onClick={() => onApproveQuote(q)}
                    disabled={isApprovingQuote}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-600 hover:text-white disabled:opacity-40"
                  >
                    <CheckCircle className="h-3.5 w-3.5" /> Aprovar
                  </button>
                )}
                {onWhatsApp && phoneClean && (
                  <button
                    type="button"
                    onClick={() => onWhatsApp(q)}
                    aria-label="Enviar orçamento por WhatsApp"
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#25D366]/15 text-[#25D366] transition hover:bg-[#25D366] hover:text-black"
                  >
                    <Smartphone className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onPrintClient(q)}
                  aria-label="Imprimir proposta PDF"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-white/75 transition hover:bg-white/[0.12] hover:text-white"
                >
                  <FileText className="h-4 w-4" />
                </button>
              </div>
            </article>
          );
        })}
        {visibleQuotes.length === 0 && (
          <div className="admin-panel">
            <AdminEmptyState
              title="Nenhum orçamento nesta etapa"
              description={
                pipelineTab === "ALL"
                  ? "Novas solicitações e propostas manuais aparecerão aqui."
                  : "Alterne a aba do funil ou crie um novo orçamento."
              }
            />
          </div>
        )}
      </div>

      <div className="admin-table-wrap hidden overflow-x-auto no-scrollbar md:block">
        <table className="admin-table min-w-[920px]">
          <thead>
            <tr>
              <th className="w-10">
                <input
                  type="checkbox"
                  aria-label="Selecionar todos os orçamentos visíveis"
                  checked={allSelected}
                  onChange={() =>
                    setSelectedIds(
                      allSelected ? new Set() : new Set(visibleQuotes.map((quote) => quote.id)),
                    )
                  }
                  className="h-4 w-4 accent-blue-500"
                />
              </th>
              <th>Peça</th>
              <th>Cliente</th>
              <th>Material</th>
              <th className="text-right">Preço</th>
              <th className="text-center">Status / Validade</th>
              <th className="text-center">Data</th>
              <th className="sticky right-0 z-10 min-w-[230px] bg-[#11141b] text-right shadow-[-12px_0_20px_rgba(0,0,0,0.22)]">
                Ações
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleQuotes.map((q) => {
              const price = q.total || q.estimatedPrice || 0;
              const phoneClean = (q.phone || "").replace(/\D/g, "");
              const validity = getValidityMeta(q);
              const isConverted = q.status === "CONVERTED_TO_ORDER" || Boolean(q.convertedOrderId);
              const isClosed = CLOSED_STATUSES.has(q.status || "");
              const canMarkSent =
                Boolean(onMarkSent) &&
                !isConverted &&
                !isClosed &&
                q.status !== "SENT_TO_CUSTOMER" &&
                q.status !== "APPROVED";
              const canApprove = !isConverted && !isClosed;
              return (
                <tr key={q.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Selecionar orçamento ${q.fileName}`}
                      checked={selectedIds.has(q.id)}
                      onChange={() => toggleQuote(q.id)}
                      className="h-4 w-4 accent-blue-500"
                    />
                  </td>
                  {/* PEÇA + THUMBNAIL */}
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
                        {q.imageUrl ? (
                          <img src={q.imageUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-white/25" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="max-w-[180px] truncate text-sm font-bold text-white/90">
                          {q.fileName}
                        </p>
                        <p className="flex items-center gap-1 font-mono text-[11px] text-white/45">
                          #{q.id.slice(0, 8)}
                          {q.source === "calculator" && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-primary">
                              <Calculator className="h-2.5 w-2.5" /> calc
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* CLIENTE + TELEFONE */}
                  <td>
                    <p className="text-xs font-semibold text-white/80">{q.userName || "—"}</p>
                    {q.phone && (
                      <p className="font-mono text-[11px] text-white/45">{formatPhone(q.phone)}</p>
                    )}
                  </td>

                  {/* MATERIAL */}
                  <td className="text-xs font-medium text-white/60">{q.materialId || "—"}</td>

                  {/* PREÇO */}
                  <td className="text-right">
                    <p className="font-mono text-sm font-black tabular-nums text-white">
                      {formatBRL(price)}
                    </p>
                    {q.quantity && q.quantity > 1 && q.unitPrice ? (
                      <p className="font-mono text-[11px] text-white/45">
                        {formatBRL(q.unitPrice)} / un · {q.quantity}x
                      </p>
                    ) : null}
                  </td>

                  {/* STATUS + VALIDADE */}
                  <td className="text-center">
                    <div className="flex flex-col items-center gap-1">
                      <StatusBadge status={q.status} />
                      {validity && (
                        <span
                          className={`text-[10px] font-semibold ${
                            validity.expired ? "text-red-300" : "text-white/50"
                          }`}
                        >
                          {validity.label}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* DATA */}
                  <td className="text-center font-mono text-[11px] text-white/50">
                    {formatDate(q.createdAt)}
                  </td>

                  {/* AÇÕES */}
                  <td className="sticky right-0 z-[5] bg-[#11141b] text-right shadow-[-12px_0_20px_rgba(0,0,0,0.22)]">
                    <div className="ml-auto flex max-w-[240px] flex-wrap items-center justify-end gap-1.5">
                      {isConverted && q.convertedOrderId && onOpenOrder && (
                        <button
                          type="button"
                          onClick={() => onOpenOrder(q.convertedOrderId!)}
                          title="Abrir pedido vinculado"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-400/25 bg-blue-500/10 px-2.5 text-[11px] font-semibold text-blue-200 transition hover:bg-blue-500 hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Ver pedido
                        </button>
                      )}
                      {(q.calcSnapshot || q.calculationProject || q.source === "calculator") && (
                        <>
                          <button
                            onClick={() => onEditInCalculator(q)}
                            title="Editar este orçamento na calculadora"
                            className="grid h-8 w-8 place-items-center rounded-lg bg-blue-500/10 text-blue-300 transition hover:bg-blue-500 hover:text-white"
                          >
                            <Calculator className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDuplicateInCalculator(q)}
                            title="Duplicar como base de um novo orçamento"
                            className="grid h-8 w-8 place-items-center rounded-lg bg-violet-500/10 text-violet-300 transition hover:bg-violet-500 hover:text-white"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => onPrintClient(q)}
                        title="Imprimir proposta do cliente"
                        className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.04] text-white/60 transition hover:bg-white/[0.1] hover:text-white"
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onPrintProduction(q)}
                        title="Imprimir ficha interna de produção"
                        className="grid h-8 w-8 place-items-center rounded-lg bg-orange-500/10 text-orange-300 transition hover:bg-orange-500 hover:text-white"
                      >
                        <Factory className="h-4 w-4" />
                      </button>
                      {canMarkSent && (
                        <button
                          type="button"
                          onClick={() => onMarkSent?.(q)}
                          title="Marcar enviado ao cliente"
                          className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-500/10 text-cyan-300 transition hover:bg-cyan-500 hover:text-white"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {onWhatsApp && phoneClean && (
                        <button
                          onClick={() => onWhatsApp(q)}
                          title="Enviar orçamento por WhatsApp"
                          className="grid h-8 w-8 place-items-center rounded-lg bg-[#25D366]/10 text-[#25D366] transition hover:bg-[#25D366] hover:text-black"
                        >
                          <Smartphone className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => onSelectQuote(q)}
                        title="Visualizar e editar orçamento"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary/12 px-2.5 text-[11px] font-bold text-blue-300 transition hover:bg-primary hover:text-white"
                      >
                        <PencilLine className="h-3.5 w-3.5" /> Editar
                      </button>
                      {canApprove && (
                        <button
                          onClick={() => onApproveQuote(q)}
                          disabled={isApprovingQuote}
                          title="Aprovar e criar pedido"
                          className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-300 transition hover:bg-emerald-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <CheckCircle className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => onDeleteQuote("quotes", q.id)}
                        title="Mover orçamento para lixeira"
                        className="grid h-8 w-8 place-items-center rounded-lg bg-red-500/10 text-red-300 transition hover:bg-red-500 hover:text-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {visibleQuotes.length === 0 && (
              <tr>
                <td colSpan={8} className="p-0">
                  <AdminEmptyState
                    title="Nenhum orçamento nesta etapa"
                    description={
                      pipelineTab === "ALL"
                        ? "Novas solicitações e propostas manuais aparecerão aqui."
                        : "Alterne a aba do funil ou crie um novo orçamento."
                    }
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {hasMore && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="h-10 rounded-xl border border-white/10 bg-white/[0.035] px-5 text-xs font-bold text-white/70 transition hover:border-white/20 hover:text-white disabled:cursor-wait disabled:opacity-50"
          >
            {loadingMore ? "Carregando..." : "Carregar mais orçamentos"}
          </button>
        </div>
      )}
    </motion.div>
  );
});

export default AdminQuotesPanel;
