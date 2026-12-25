import type { Order, OrderStatus, Quote } from "../types/domain";

export type FinancialState = "PAID" | "PARTIAL" | "PENDING" | "ON_HOLD";

export interface PaymentSummary {
  state: FinancialState;
  label: string;
  shortLabel: string;
  customerLabel: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  isPaid: boolean;
  isPartial: boolean;
  isOnHold: boolean;
  paymentTermsLabel: string;
  badgeClassName: string;
}

const EPSILON = 0.009;

function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

/**
 * Deriva a situação financeira independentemente da etapa de produção.
 *
 * Regra inegociável: avançar produção (`QUEUE`..`COMPLETED`) ou converter um
 * orçamento **nunca** marca um pedido como `"Pago"`.
 */
export function derivePaymentSummary(
  order: Pick<
    Order,
    | "total"
    | "status"
    | "paymentStatus"
    | "paidAt"
    | "paidAmount"
    | "fulfillmentHold"
    | "paymentTerms"
  >,
): PaymentSummary {
  const totalAmount = Math.max(0, roundMoney(Number(order.total) || 0));
  const paidRaw = Math.max(0, roundMoney(Number(order.paidAmount) || 0));
  const paymentTermsLabel = (order.paymentTerms || "").trim();

  if (
    order.fulfillmentHold === true ||
    order.paymentStatus === "REFUNDED" ||
    order.paymentStatus === "CHARGED_BACK"
  ) {
    return {
      state: "ON_HOLD",
      label: "Em revisão (estorno)",
      shortLabel: "Em revisão",
      customerLabel: "Pagamento em análise",
      totalAmount,
      paidAmount: Math.min(paidRaw, totalAmount),
      balanceDue: Math.max(0, roundMoney(totalAmount - Math.min(paidRaw, totalAmount))),
      isPaid: false,
      isPartial: false,
      isOnHold: true,
      paymentTermsLabel,
      badgeClassName: "border-red-400/30 bg-red-500/15 text-red-300",
    };
  }

  const paidByTotal = totalAmount > 0 && paidRaw >= totalAmount - EPSILON;
  if (
    order.paymentStatus === "APPROVED" ||
    Boolean(order.paidAt) ||
    order.status === "PAID" ||
    paidByTotal
  ) {
    const resolvedPaid = Math.max(totalAmount, paidRaw);
    return {
      state: "PAID",
      label: "Pago",
      shortLabel: "Pago",
      customerLabel: "Pagamento confirmado",
      totalAmount,
      paidAmount: resolvedPaid,
      balanceDue: 0,
      isPaid: true,
      isPartial: false,
      isOnHold: false,
      paymentTermsLabel,
      badgeClassName: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
    };
  }

  if (paidRaw > 0 && paidRaw < totalAmount - EPSILON) {
    return {
      state: "PARTIAL",
      label: "Parcialmente recebido",
      shortLabel: "Parcial",
      customerLabel: "Entrada recebida",
      totalAmount,
      paidAmount: paidRaw,
      balanceDue: Math.max(0, roundMoney(totalAmount - paidRaw)),
      isPaid: false,
      isPartial: true,
      isOnHold: false,
      paymentTermsLabel,
      badgeClassName: "border-sky-400/30 bg-sky-500/15 text-sky-300",
    };
  }

  return {
    state: "PENDING",
    label: "A receber",
    shortLabel: "A receber",
    customerLabel: "Pagamento pendente",
    totalAmount,
    paidAmount: 0,
    balanceDue: totalAmount,
    isPaid: false,
    isPartial: false,
    isOnHold: false,
    paymentTermsLabel,
    badgeClassName: "border-amber-400/30 bg-amber-500/10 text-amber-300",
  };
}

/** Rótulos de exibição da produção — preservam os valores do enum `OrderStatus`. */
export const PRODUCTION_STAGE_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Aguard. liberação",
  PAID: "Liberado (legado)",
  QUEUE: "Na fila",
  SLICING: "Fatiamento",
  PRINTING: "Em produção",
  FINISHING: "Acabamento",
  READY: "Pronto",
  SHIPPED: "Enviado",
  COMPLETED: "Entregue",
  CANCELED: "Cancelado",
};

/** Rótulos amigáveis para o cliente em `MyOrders.tsx`. */
export const CUSTOMER_PRODUCTION_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Aguardando liberação",
  PAID: "Liberado para fila",
  QUEUE: "Na fila de impressão",
  SLICING: "Preparação / Fatiamento",
  PRINTING: "Em impressão",
  FINISHING: "Acabamento",
  READY: "Pronto para retirada / envio",
  SHIPPED: "Enviado",
  COMPLETED: "Entregue",
  CANCELED: "Cancelado",
};

export const PRODUCTION_STAGE_COLORS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "border-amber-400/25 bg-amber-500/10 text-amber-300",
  PAID: "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
  QUEUE: "border-blue-400/25 bg-blue-500/10 text-blue-300",
  SLICING: "border-indigo-400/25 bg-indigo-500/10 text-indigo-300",
  PRINTING: "border-sky-400/25 bg-sky-500/10 text-sky-300",
  FINISHING: "border-cyan-400/25 bg-cyan-500/10 text-cyan-300",
  READY: "border-teal-400/25 bg-teal-500/10 text-teal-300",
  SHIPPED: "border-blue-400/30 bg-blue-500/15 text-blue-200",
  COMPLETED: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
  CANCELED: "border-red-400/25 bg-red-500/10 text-red-300",
};

const NEXT_STAGE_MAP: Record<OrderStatus, OrderStatus | null> = {
  PENDING_PAYMENT: "QUEUE",
  PAID: "QUEUE",
  QUEUE: "SLICING",
  SLICING: "PRINTING",
  PRINTING: "FINISHING",
  FINISHING: "READY",
  READY: "SHIPPED",
  SHIPPED: "COMPLETED",
  COMPLETED: null,
  CANCELED: null,
};

export function getNextProductionStage(status: OrderStatus): OrderStatus | null {
  return NEXT_STAGE_MAP[status] ?? null;
}

export const ACTIVE_PRODUCTION_STAGES = new Set<OrderStatus>([
  "QUEUE",
  "SLICING",
  "PRINTING",
  "FINISHING",
  "READY",
]);

const OPEN_QUOTE_STATUSES = new Set(["PENDING", "IN_REVIEW", "SENT_TO_CUSTOMER", "APPROVED"]);

export interface FinancialKpis {
  receivedRevenue: number;
  paidOrdersCount: number;
  receivableAmount: number;
  receivableOrdersCount: number;
  onHoldAmount: number;
  onHoldCount: number;
  activeProductionCount: number;
  openQuotesCount: number;
  openQuotesAmount: number;
}

/**
 * Calcula KPIs financeiros e comerciais estritamente separados:
 * Caixa Recebido != A Receber de Pedidos != Propostas em Aberto.
 */
export function computeFinancialKpis(
  orders: readonly Order[],
  quotes: readonly Quote[],
): FinancialKpis {
  let receivedRevenue = 0;
  let paidOrdersCount = 0;
  let receivableAmount = 0;
  let receivableOrdersCount = 0;
  let onHoldAmount = 0;
  let onHoldCount = 0;
  let activeProductionCount = 0;

  for (const order of orders) {
    if (order.status === "CANCELED") continue;
    if (ACTIVE_PRODUCTION_STAGES.has(order.status)) {
      activeProductionCount += 1;
    }

    const summary = derivePaymentSummary(order);
    if (summary.isOnHold) {
      onHoldCount += 1;
      onHoldAmount += summary.totalAmount;
      continue;
    }
    if (summary.isPaid) {
      paidOrdersCount += 1;
    }
    receivedRevenue += summary.paidAmount;
    if (summary.balanceDue > EPSILON) {
      receivableOrdersCount += 1;
      receivableAmount += summary.balanceDue;
    }
  }

  let openQuotesCount = 0;
  let openQuotesAmount = 0;
  for (const quote of quotes) {
    const status = quote.status || "PENDING";
    if (!OPEN_QUOTE_STATUSES.has(status) || quote.convertedOrderId) continue;
    openQuotesCount += 1;
    openQuotesAmount += Math.max(0, Number(quote.total || quote.estimatedPrice || 0));
  }

  return {
    receivedRevenue: roundMoney(receivedRevenue),
    paidOrdersCount,
    receivableAmount: roundMoney(receivableAmount),
    receivableOrdersCount,
    onHoldAmount: roundMoney(onHoldAmount),
    onHoldCount,
    activeProductionCount,
    openQuotesCount,
    openQuotesAmount: roundMoney(openQuotesAmount),
  };
}
