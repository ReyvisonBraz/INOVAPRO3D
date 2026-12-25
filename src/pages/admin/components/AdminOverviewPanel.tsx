import { memo, useMemo } from "react";
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  ExternalLink,
  Layers,
  Sparkles,
  Trash2,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "../../../components/ui/Button";
import { OrderItemThumb } from "../../../components/ui/OrderItemThumb";
import type { Order, Quote } from "../../../types/domain";
import { formatBRL } from "../../../lib/pricing";
import { derivePaymentSummary } from "../../../lib/paymentState";
import { PRODUCTION_STAGES, type AdminTabId } from "../adminConfig";
import { openAdminCalculator } from "../adminCalculatorEvents";
import { AdminOverviewSummary } from "./AdminOverviewSummary";

interface AdminOverviewPanelProps {
  orders: Order[];
  quotes: Quote[];
  searchTerm: string;
  onSelectOrder: (order: Order) => void;
  onCancelOrder: (order: Order) => void;
  onDeleteOrder: (order: Order) => void;
  onTabChange: (tab: AdminTabId) => void;
}

const CHART_COLORS = ["#f59e0b", "#38bdf8", "#14b8a6", "#10b981"];

const AdminOverviewPanel = memo(function AdminOverviewPanel({
  orders,
  quotes,
  searchTerm,
  onSelectOrder,
  onCancelOrder,
  onDeleteOrder,
  onTabChange,
}: AdminOverviewPanelProps) {
  const chartData = useMemo(() => {
    const totals = new Map<string, number>();
    for (const order of orders) {
      if (order.status === "CANCELED") continue;
      const label = new Date((order.createdAt?.seconds ?? 0) * 1000).toLocaleDateString("pt-BR");
      const paid = derivePaymentSummary(order).paidAmount;
      totals.set(label, (totals.get(label) ?? 0) + paid);
    }
    return [...totals].map(([name, total]) => ({ name, total })).reverse();
  }, [orders]);

  const pieData = useMemo(() => {
    let waiting = 0;
    let producing = 0;
    let readyOrShipped = 0;
    let delivered = 0;
    for (const order of orders) {
      if (order.status === "CANCELED") continue;
      if (order.status === "PENDING_PAYMENT" || order.status === "PAID") waiting += 1;
      else if (["QUEUE", "SLICING", "PRINTING", "FINISHING"].includes(order.status)) producing += 1;
      else if (order.status === "READY" || order.status === "SHIPPED") readyOrShipped += 1;
      else if (order.status === "COMPLETED") delivered += 1;
    }
    return [
      { name: "Aguard. liberação", value: waiting },
      { name: "Em produção", value: producing },
      { name: "Prontos / Enviados", value: readyOrShipped },
      { name: "Entregues", value: delivered },
    ];
  }, [orders]);

  const ordersByStatus = useMemo(() => {
    const grouped = new Map<string, Order[]>();
    const search = searchTerm.trim().toLocaleLowerCase("pt-BR");
    for (const order of orders) {
      if (order.status === "CANCELED") continue;
      const itemText = order.items?.map((i) => i.name || i.fileName || "").join(" ") ?? "";
      if (
        search &&
        !order.userName?.toLocaleLowerCase("pt-BR").includes(search) &&
        !order.id.toLocaleLowerCase("pt-BR").includes(search) &&
        !itemText.toLocaleLowerCase("pt-BR").includes(search)
      ) {
        continue;
      }
      grouped.set(order.status, [...(grouped.get(order.status) ?? []), order]);
    }
    return grouped;
  }, [orders, searchTerm]);

  const visibleStages = useMemo(
    () =>
      PRODUCTION_STAGES.filter(
        (stage) => stage.id !== "PAID" || (ordersByStatus.get("PAID")?.length ?? 0) > 0,
      ),
    [ordersByStatus],
  );

  return (
    <motion.div
      role="region"
      aria-label="Visão geral do painel administrativo"
      key="overview"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="space-y-6"
    >
      <AdminOverviewSummary
        orders={orders}
        quotes={quotes}
        onSelectTab={onTabChange}
        onSelectOrder={onSelectOrder}
      />

      <section className="overflow-hidden rounded-3xl border border-blue-400/20 bg-[#0d1422] shadow-[0_24px_80px_rgba(0,0,0,0.22)]">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-blue-300/25 bg-blue-400/15">
              <Calculator className="h-7 w-7 text-blue-200" />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-200">
                2 versões disponíveis · PDFs preservados
              </span>
              <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                Calculadora de custos e orçamento
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/65">
                Use a <strong>Simples / Expressa</strong> para calcular rápido (filamento + máquina
                × lucro) ou a <strong>Completa / Anti-Prejuízo</strong> com fatiador, múltiplas
                bandejas, estoque, mão de obra, simulador de cenários e ficha de produção.
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
            <Button
              type="button"
              onClick={() => openAdminCalculator({ mode: "NEW", calcMode: "QUICK" })}
              className="min-h-11 rounded-xl border border-cyan-400/30 bg-cyan-500/15 px-4 text-sm font-semibold text-cyan-100 hover:bg-cyan-500/25"
            >
              <Sparkles className="mr-2 h-4 w-4" /> Calculadora Simples
            </Button>
            <Button
              type="button"
              onClick={() => openAdminCalculator({ mode: "NEW", calcMode: "FULL" })}
              className="min-h-11 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-500"
            >
              <Calculator className="mr-2 h-4 w-4" /> Calculadora Completa
            </Button>
            <a
              href="/calculadora"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] px-4 text-sm font-semibold text-white/75 transition hover:bg-white/[0.08] hover:text-white"
            >
              <ExternalLink className="mr-2 h-4 w-4" /> Nova tela
            </a>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="h-4 w-4 text-primary" /> Esteira de Produção
            </h3>
            <p className="mt-0.5 text-xs text-white/55">
              Etapa de produção e pagamento exibidos separadamente em cada cartão
            </p>
          </div>
          <button
            type="button"
            onClick={() => onTabChange("orders")}
            className="w-fit rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/[0.08] hover:text-white"
          >
            Abrir Pedidos / Chão de Fábrica
          </button>
        </div>

        <div
          className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-4 no-scrollbar sm:mx-0 sm:gap-4 sm:px-0"
          role="list"
          aria-label="Esteira de produção - Kanban"
        >
          {visibleStages.map((stage) => {
            const stageOrders = ordersByStatus.get(stage.id) || [];
            const Icon = stage.icon;
            return (
              <div
                key={stage.id}
                role="listitem"
                aria-label={`${stage.label}: ${stageOrders.length} pedidos`}
                className="flex h-[390px] min-w-[260px] flex-shrink-0 snap-start flex-col rounded-2xl border border-white/[0.07] bg-[#0c1017] sm:h-[420px] sm:min-w-[290px]"
              >
                <div className="border-b border-white/[0.07] bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0 text-primary" />
                      <h4 className="truncate text-xs font-semibold text-white/90">
                        {stage.label}
                      </h4>
                    </div>
                    <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-xs font-semibold tabular-nums text-white/70">
                      {stageOrders.length}
                    </span>
                  </div>
                </div>
                <div className="flex-1 space-y-2.5 overflow-y-auto p-3 no-scrollbar">
                  {stageOrders.map((order) => {
                    const payment = derivePaymentSummary(order);
                    const firstItem = order.items?.[0];
                    const itemTitle =
                      firstItem?.name || firstItem?.fileName || "Pedido personalizado";
                    return (
                      <article
                        key={order.id}
                        className="group relative rounded-xl border border-white/[0.07] bg-[#131823] p-3 transition hover:border-blue-400/35"
                      >
                        <button
                          type="button"
                          className="w-full text-left"
                          onClick={() => onSelectOrder(order)}
                        >
                          <div className="flex items-start gap-2.5">
                            <OrderItemThumb
                              src={firstItem?.image}
                              name={itemTitle}
                              decorative
                              className="h-10 w-10 rounded-lg border border-white/10"
                            />
                            <div className="min-w-0 flex-1">
                              <h5 className="truncate text-xs font-semibold text-white">
                                {itemTitle}
                              </h5>
                              <p className="truncate text-xs text-white/55">
                                {order.userName || "Cliente"}
                              </p>
                            </div>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${payment.badgeClassName}`}
                            >
                              {payment.shortLabel}
                            </span>
                            <span className="font-mono text-xs font-semibold text-white">
                              {formatBRL(order.total || 0)}
                            </span>
                          </div>
                        </button>
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                          <span className="font-mono text-[11px] text-white/45">
                            #{order.id.slice(0, 8)}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            {order.status !== "COMPLETED" && (
                              <button
                                type="button"
                                onClick={() => onCancelOrder(order)}
                                className="grid h-7 w-7 place-items-center rounded-lg bg-red-500/10 text-red-300 transition hover:bg-red-500 hover:text-white"
                                title="Cancelar pedido"
                                aria-label="Cancelar pedido"
                              >
                                <AlertCircle className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteOrder(order)}
                              className="grid h-7 w-7 place-items-center rounded-lg bg-red-500/10 text-red-300 transition hover:bg-red-500 hover:text-white"
                              title="Mover para lixeira"
                              aria-label="Mover para lixeira"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectOrder(order)}
                              className="grid h-7 w-7 place-items-center rounded-lg text-white/55 transition hover:bg-primary/15 hover:text-primary"
                              title="Ver pedido"
                              aria-label="Ver pedido"
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                  {!stageOrders.length && (
                    <div className="py-10 text-center">
                      <p className="mx-auto w-4/5 rounded-xl border border-dashed border-white/10 p-3 text-xs text-white/40">
                        Sem pedidos
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-4">
        <div className="h-[280px] rounded-2xl border border-white/[0.08] bg-[#0e121a] p-4 sm:h-[340px] sm:p-6 xl:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Caixa recebido por data</h3>
            <span className="text-xs text-white/45">Somente valores confirmados / recebidos</span>
          </div>
          <ResponsiveContainer width="100%" height="88%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff0d" vertical={false} />
              <XAxis dataKey="name" stroke="#ffffff20" fontSize={11} tick={{ fill: "#94a3b8" }} />
              <YAxis stroke="#ffffff20" fontSize={11} tick={{ fill: "#94a3b8" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0c1017",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="total"
                stroke="#10b981"
                strokeWidth={2.5}
                fill="url(#colorTotal)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0e121a] p-5">
          <div className="relative h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={6}
                  dataKey="value"
                >
                  {pieData.map((_, index) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tabular-nums text-white">
                {orders.filter((o) => o.status !== "CANCELED").length}
              </span>
              <span className="text-xs text-white/50">Ativos</span>
            </div>
          </div>
          <div className="mt-3 grid w-full grid-cols-2 gap-1.5 text-[11px]">
            {pieData.map((entry, idx) => (
              <div key={entry.name} className="flex items-center gap-1.5 text-white/65">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                />
                <span className="truncate">{entry.name}</span>
                <span className="ml-auto font-mono text-white/85">{entry.value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </motion.div>
  );
});

export default AdminOverviewPanel;
