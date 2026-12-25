import { ArrowUpRight, FileText, Package, Wallet, Factory, Clock3 } from "lucide-react";
import { OrderItemThumb } from "../../../components/ui/OrderItemThumb";
import type { AdminTabId } from "../adminConfig";
import type { Order, Quote } from "../../../types/domain";
import { formatBRL } from "../../../lib/pricing";
import {
  computeFinancialKpis,
  derivePaymentSummary,
  PRODUCTION_STAGE_COLORS,
  PRODUCTION_STAGE_LABELS,
} from "../../../lib/paymentState";

interface AdminOverviewSummaryProps {
  orders: Order[];
  quotes: Quote[];
  onSelectTab: (tab: AdminTabId) => void;
  onSelectOrder?: (order: Order) => void;
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone = "default",
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "success" | "warning" | "info";
}) {
  const styles = {
    default: "border-white/[0.08] bg-white/[0.025]",
    success: "border-emerald-400/20 bg-emerald-500/[0.06]",
    warning: "border-amber-400/20 bg-amber-500/[0.06]",
    info: "border-blue-400/20 bg-blue-500/[0.06]",
  }[tone];
  const iconStyles = {
    default: "border-white/10 bg-white/[0.05] text-white/75",
    success: "border-emerald-400/25 bg-emerald-500/15 text-emerald-300",
    warning: "border-amber-400/25 bg-amber-500/15 text-amber-300",
    info: "border-blue-400/25 bg-blue-500/15 text-blue-300",
  }[tone];

  return (
    <div className={`relative overflow-hidden rounded-2xl border p-5 sm:p-6 ${styles}`}>
      <div className="flex items-center justify-between">
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-lg border ${iconStyles}`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 text-xs font-semibold text-white/65">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-bold tracking-tight tabular-nums text-white sm:text-3xl">
        {value}
      </p>
      {sub && <p className="mt-1.5 text-xs text-white/50">{sub}</p>}
    </div>
  );
}

const QUOTE_STATUS_BADGES: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Guardado", className: "bg-amber-400/10 text-amber-300 border-amber-400/20" },
  IN_REVIEW: { label: "Em análise", className: "bg-sky-400/10 text-sky-300 border-sky-400/20" },
  SENT_TO_CUSTOMER: {
    label: "Aguard. resposta",
    className: "bg-cyan-400/10 text-cyan-300 border-cyan-400/20",
  },
  APPROVED: {
    label: "Aprovado",
    className: "bg-emerald-400/10 text-emerald-300 border-emerald-400/20",
  },
  CONVERTED_TO_ORDER: {
    label: "Convertido",
    className: "bg-blue-400/10 text-blue-300 border-blue-400/20",
  },
  REJECTED: { label: "Recusado", className: "bg-red-400/10 text-red-300 border-red-400/20" },
  CANCELED: { label: "Cancelado", className: "bg-white/10 text-white/60 border-white/15" },
  DISCARDED: { label: "Descartado", className: "bg-white/10 text-white/60 border-white/15" },
};

export function AdminOverviewSummary({
  orders,
  quotes,
  onSelectTab,
  onSelectOrder,
}: AdminOverviewSummaryProps) {
  const kpis = computeFinancialKpis(orders, quotes);
  const validOrders = orders.filter((order) => order.status !== "CANCELED");

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatCard
          icon={Wallet}
          label="Caixa recebido"
          value={formatBRL(kpis.receivedRevenue)}
          sub={`${kpis.paidOrdersCount} pedido${kpis.paidOrdersCount === 1 ? "" : "s"} quitado${kpis.paidOrdersCount === 1 ? "" : "s"}${kpis.onHoldCount > 0 ? ` · ${kpis.onHoldCount} em revisão` : ""}`}
          tone="success"
        />
        <StatCard
          icon={Clock3}
          label="A receber (pedidos)"
          value={formatBRL(kpis.receivableAmount)}
          sub={`${kpis.receivableOrdersCount} pedido${kpis.receivableOrdersCount === 1 ? "" : "s"} com saldo pendente`}
          tone={kpis.receivableAmount > 0 ? "warning" : "default"}
        />
        <StatCard
          icon={Factory}
          label="Em produção"
          value={String(kpis.activeProductionCount)}
          sub="na fila, fatiamento, imprimindo ou pronto"
          tone="info"
        />
        <StatCard
          icon={FileText}
          label="Propostas em aberto"
          value={formatBRL(kpis.openQuotesAmount)}
          sub={`${kpis.openQuotesCount} orçamento${kpis.openQuotesCount === 1 ? "" : "s"} (não somado ao caixa)`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white/90">
              <Package className="h-4 w-4 text-primary" /> Últimos pedidos
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab("orders")}
              className="group flex shrink-0 items-center gap-1 text-xs font-semibold text-white/55 transition-colors hover:text-white"
            >
              Ver todos
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
          <div className="space-y-2">
            {validOrders.length === 0 && (
              <p className="py-8 text-center text-xs text-white/40">Nenhum pedido ainda.</p>
            )}
            {validOrders.slice(0, 5).map((order) => {
              const payment = derivePaymentSummary(order);
              const firstItem = order.items?.[0];
              const itemTitle = firstItem?.name || firstItem?.fileName || "Pedido personalizado";
              const extraCount = Math.max(0, (order.items?.length ?? 0) - 1);
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => (onSelectOrder ? onSelectOrder(order) : onSelectTab("orders"))}
                  className="flex w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-transparent p-3 text-left transition-colors hover:border-white/[0.08] hover:bg-white/[0.04]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative shrink-0">
                      <OrderItemThumb
                        src={firstItem?.image}
                        name={itemTitle}
                        decorative
                        className="h-11 w-11 rounded-lg border border-white/10"
                      />
                      {extraCount > 0 && (
                        <span className="absolute -right-1 -top-1 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          +{extraCount}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{itemTitle}</p>
                      <p className="truncate text-xs text-white/55">
                        {order.userName || "Cliente"} ·{" "}
                        <span className="font-mono">#{order.id.slice(0, 8)}</span>
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${PRODUCTION_STAGE_COLORS[order.status]}`}
                        >
                          {PRODUCTION_STAGE_LABELS[order.status]}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${payment.badgeClassName}`}
                        >
                          {payment.shortLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-sm font-bold tabular-nums text-white">
                      {formatBRL(order.total || 0)}
                    </p>
                    {payment.isPartial && (
                      <p className="mt-0.5 font-mono text-[11px] text-amber-300">
                        Resta {formatBRL(payment.balanceDue)}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white/90">
              <FileText className="h-4 w-4 text-cyan-400" /> Últimos orçamentos
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab("quotes")}
              className="group flex shrink-0 items-center gap-1 text-xs font-semibold text-white/55 transition-colors hover:text-white"
            >
              Ver todos
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
          <div className="space-y-2">
            {quotes.length === 0 && (
              <p className="py-8 text-center text-xs text-white/40">Nenhum orçamento ainda.</p>
            )}
            {quotes.slice(0, 5).map((quote) => {
              const badge =
                QUOTE_STATUS_BADGES[quote.status || "PENDING"] ?? QUOTE_STATUS_BADGES.PENDING;
              return (
                <button
                  key={quote.id}
                  type="button"
                  onClick={() => onSelectTab("quotes")}
                  className="flex w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-transparent p-3 text-left transition-colors hover:border-white/[0.08] hover:bg-white/[0.04]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10">
                      <FileText className="h-4 w-4 text-cyan-300" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {quote.fileName || "Orçamento"}
                      </p>
                      <p className="truncate text-xs text-white/55">
                        {quote.userName || "Cliente"}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-xs font-semibold text-white/85">
                      {formatBRL(quote.total || quote.estimatedPrice || 0)}
                    </p>
                    <span
                      className={`mt-1 inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
