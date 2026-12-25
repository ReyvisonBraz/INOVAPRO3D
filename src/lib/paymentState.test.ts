import { describe, expect, it } from "vitest";
import {
  computeFinancialKpis,
  derivePaymentSummary,
  getNextProductionStage,
  PRODUCTION_STAGE_LABELS,
} from "./paymentState";
import type { Order, Quote } from "../types/domain";

const makeOrder = (patch: Partial<Order> = {}): Order => ({
  id: "ord-1",
  userId: "user-1",
  items: [{ id: "i1", name: "Peça Teste", price: 100, quantity: 1, type: "PRODUCT" }],
  total: 100,
  status: "PENDING_PAYMENT",
  ...patch,
});

const makeQuote = (patch: Partial<Quote> = {}): Quote => ({
  id: "q-1",
  userId: "user-1",
  status: "PENDING",
  fileName: "Peça",
  materialId: "PLA",
  infill: 20,
  total: 250,
  ...patch,
});

describe("derivePaymentSummary", () => {
  it("mantém pedido em produção ou entregue como 'A receber' sem pagamento confirmado", () => {
    for (const status of [
      "PENDING_PAYMENT",
      "QUEUE",
      "SLICING",
      "PRINTING",
      "READY",
      "COMPLETED",
    ] as const) {
      const summary = derivePaymentSummary(makeOrder({ status, paymentStatus: "NOT_STARTED" }));
      expect(summary.state, status).toBe("PENDING");
      expect(summary.label).toBe("A receber");
      expect(summary.isPaid).toBe(false);
      expect(summary.paidAmount).toBe(0);
      expect(summary.balanceDue).toBe(100);
    }
  });

  it("reconhece pagamento confirmado via paymentStatus APPROVED, paidAt ou legado PAID", () => {
    expect(derivePaymentSummary(makeOrder({ paymentStatus: "APPROVED" })).state).toBe("PAID");
    expect(derivePaymentSummary(makeOrder({ paidAt: { seconds: 1000 } })).state).toBe("PAID");
    expect(derivePaymentSummary(makeOrder({ status: "PAID" })).state).toBe("PAID");
    expect(derivePaymentSummary(makeOrder({ paidAmount: 100 })).isPaid).toBe(true);
  });

  it("reconhece recebimento parcial (ex.: 50% entrada / 50% entrega)", () => {
    const summary = derivePaymentSummary(
      makeOrder({
        total: 200,
        status: "PRINTING",
        paymentStatus: "PENDING",
        paidAmount: 100,
        paymentTerms: "50% entrada + 50% na entrega",
      }),
    );
    expect(summary.state).toBe("PARTIAL");
    expect(summary.isPartial).toBe(true);
    expect(summary.isPaid).toBe(false);
    expect(summary.paidAmount).toBe(100);
    expect(summary.balanceDue).toBe(100);
    expect(summary.paymentTermsLabel).toBe("50% entrada + 50% na entrega");
  });

  it("prioriza revisão financeira (ON_HOLD) quando fulfillmentHold ou estorno/chargeback", () => {
    const hold = derivePaymentSummary(
      makeOrder({
        fulfillmentHold: true,
        paymentStatus: "CHARGED_BACK",
        paidAt: { seconds: 1000 },
        status: "PRINTING",
      }),
    );
    expect(hold.state).toBe("ON_HOLD");
    expect(hold.isOnHold).toBe(true);
    expect(hold.isPaid).toBe(false);
    expect(hold.label).toBe("Em revisão (estorno)");
  });
});

describe("getNextProductionStage", () => {
  it("percorre o fluxo completo incluindo SLICING e READY", () => {
    expect(getNextProductionStage("PENDING_PAYMENT")).toBe("QUEUE");
    expect(getNextProductionStage("PAID")).toBe("QUEUE");
    expect(getNextProductionStage("QUEUE")).toBe("SLICING");
    expect(getNextProductionStage("SLICING")).toBe("PRINTING");
    expect(getNextProductionStage("PRINTING")).toBe("FINISHING");
    expect(getNextProductionStage("FINISHING")).toBe("READY");
    expect(getNextProductionStage("READY")).toBe("SHIPPED");
    expect(getNextProductionStage("SHIPPED")).toBe("COMPLETED");
    expect(getNextProductionStage("COMPLETED")).toBeNull();
    expect(getNextProductionStage("CANCELED")).toBeNull();
    expect(PRODUCTION_STAGE_LABELS.SLICING).toBe("Fatiamento");
    expect(PRODUCTION_STAGE_LABELS.READY).toBe("Pronto");
  });
});

describe("computeFinancialKpis", () => {
  it("separa caixa recebido, saldo a receber, revisão, produção e propostas abertas", () => {
    const orders: Order[] = [
      makeOrder({ id: "1", total: 200, status: "COMPLETED", paymentStatus: "APPROVED" }),
      makeOrder({ id: "2", total: 300, status: "PRINTING", paidAmount: 150 }),
      makeOrder({ id: "3", total: 120, status: "READY" }),
      makeOrder({ id: "4", total: 90, status: "QUEUE", fulfillmentHold: true }),
      makeOrder({ id: "5", total: 500, status: "CANCELED" }),
    ];
    const quotes: Quote[] = [
      makeQuote({ id: "q1", status: "PENDING", total: 400 }),
      makeQuote({ id: "q2", status: "SENT_TO_CUSTOMER", total: 150 }),
      makeQuote({ id: "q3", status: "CONVERTED_TO_ORDER", total: 999, convertedOrderId: "2" }),
      makeQuote({ id: "q4", status: "APPROVED", total: 100, convertedOrderId: "3" }),
      makeQuote({ id: "q5", status: "REJECTED", total: 700 }),
    ];

    const kpis = computeFinancialKpis(orders, quotes);
    expect(kpis.receivedRevenue).toBe(350); // 200 + 150
    expect(kpis.paidOrdersCount).toBe(1);
    expect(kpis.receivableAmount).toBe(270); // 150 (restante #2) + 120 (#3)
    expect(kpis.receivableOrdersCount).toBe(2);
    expect(kpis.onHoldCount).toBe(1);
    expect(kpis.onHoldAmount).toBe(90);
    expect(kpis.activeProductionCount).toBe(3); // #2 PRINTING, #3 READY, #4 QUEUE
    expect(kpis.openQuotesCount).toBe(2); // q1 + q2
    expect(kpis.openQuotesAmount).toBe(550); // 400 + 150
  });
});
