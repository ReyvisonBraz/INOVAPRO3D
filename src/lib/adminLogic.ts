import type { Coupon, Customer, Material, Order } from "../types/domain";
import { toJsDate } from "./utils";

/**
 * Normaliza telefone brasileiro para dígitos com DDI 55 (12 ou 13 dígitos).
 * Retorna "" quando o número não tem comprimento válido (ex.: "123").
 */
export function normalizeBrazilWhatsApp(rawPhone: string | null | undefined): string {
  const digits = String(rawPhone ?? "").replace(/\D/g, "");
  if (digits.length >= 12 && digits.length <= 13 && digits.startsWith("55")) return digits;
  if (digits.length >= 10 && digits.length <= 11) return `55${digits}`;
  return "";
}

/**
 * Verifica se um pedido pertence ao cliente informado sem nunca casar campos vazios
 * (evita que pedidos de balcão sem email vazem para clientes sem email).
 */
export function matchesCustomerOrder(
  customer: Pick<Customer, "id" | "email" | "phone" | "whatsapp">,
  order: Pick<Order, "customerId" | "userId" | "userEmail" | "phone">,
): boolean {
  if (customer.id) {
    if (order.customerId && order.customerId === customer.id) return true;
    if (order.userId && order.userId !== "guest" && order.userId === customer.id) return true;
  }

  const customerEmail = (customer.email ?? "").trim().toLowerCase();
  const orderEmail = (order.userEmail ?? "").trim().toLowerCase();
  if (customerEmail && orderEmail && customerEmail === orderEmail) return true;

  const orderPhone = normalizeBrazilWhatsApp(order.phone);
  if (orderPhone) {
    const customerPhones = [
      normalizeBrazilWhatsApp(customer.phone),
      normalizeBrazilWhatsApp(customer.whatsapp),
    ].filter(Boolean);
    if (customerPhones.includes(orderPhone)) return true;
  }

  return false;
}

function escapeCsvCell(value: unknown): string {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Gera CSV compatível com Excel (UTF-8 BOM, RFC-4180 e nome de arquivo ISO).
 */
export function buildCustomersCsv(
  customers: Customer[],
  now: Date = new Date(),
): { content: string; filename: string } {
  const headers = ["Nome", "Email", "Telefone", "Tags", "Data de Cadastro"];
  const rows = customers.map((customer) => {
    const createdAt = toJsDate(customer.createdAt);
    return [
      escapeCsvCell(customer.name),
      escapeCsvCell(customer.email),
      escapeCsvCell(customer.phone || customer.whatsapp || ""),
      escapeCsvCell((customer.tags || []).join("; ")),
      escapeCsvCell(createdAt ? createdAt.toLocaleDateString("pt-BR") : "N/A"),
    ].join(",");
  });

  const isoDate = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  return {
    content: "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows].join("\r\n"),
    filename: `clientes_INOVAPRO_${isoDate}.csv`,
  };
}

export interface CouponDraftInput {
  code: string;
  type: "percentage" | "fixed";
  value: string;
  minOrderValue: string;
  maxUses: string;
  description: string;
  expiresAt: string;
}

export interface ParsedCouponDraft {
  code: string;
  type: "percentage" | "fixed";
  value: number;
  minOrderValue: number | null;
  maxUses: number | null;
  description: string | null;
  expiresAt: Date | null;
}

export type ParseCouponResult =
  { ok: true; data: ParsedCouponDraft } | { ok: false; error: string };

function parseLocaleDecimal(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) return NaN;
  return Number(cleaned);
}

/**
 * Valida e normaliza rascunho de cupom, evitando NaN, código duplicado
 * e expiração adiantada por UTC midnight (salva YYYY-MM-DD como 23:59:59.999 local).
 */
export function parseCouponDraft(
  form: CouponDraftInput,
  existingCoupons: Array<Pick<Coupon, "code">> = [],
): ParseCouponResult {
  const code = form.code.trim().toUpperCase();
  if (!code) {
    return { ok: false, error: "Informe o código do cupom." };
  }

  const duplicated = existingCoupons.some((coupon) => coupon.code.trim().toUpperCase() === code);
  if (duplicated) {
    return { ok: false, error: `Já existe um cupom com o código "${code}".` };
  }

  const value = parseLocaleDecimal(form.value);
  if (!Number.isFinite(value) || value <= 0) {
    return { ok: false, error: "Informe um valor de desconto válido maior que zero." };
  }
  if (form.type === "percentage" && value > 100) {
    return { ok: false, error: "Percentual máximo: 100%." };
  }

  let minOrderValue: number | null = null;
  if (form.minOrderValue.trim() !== "") {
    const parsed = parseLocaleDecimal(form.minOrderValue);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return { ok: false, error: "Pedido mínimo inválido." };
    }
    minOrderValue = Number(parsed.toFixed(2));
  }

  let maxUses: number | null = null;
  if (form.maxUses.trim() !== "") {
    const trimmed = form.maxUses.trim();
    if (!/^\d+$/.test(trimmed)) {
      return { ok: false, error: "Limite de usos deve ser um número inteiro positivo." };
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return { ok: false, error: "Limite de usos deve ser maior que zero." };
    }
    maxUses = parsed;
  }

  let expiresAt: Date | null = null;
  if (form.expiresAt.trim() !== "") {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(form.expiresAt.trim());
    if (!match) {
      return { ok: false, error: "Data de validade inválida." };
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const candidate = new Date(year, month - 1, day, 23, 59, 59, 999);
    if (
      Number.isNaN(candidate.getTime()) ||
      candidate.getFullYear() !== year ||
      candidate.getMonth() !== month - 1 ||
      candidate.getDate() !== day
    ) {
      return { ok: false, error: "Data de validade inválida." };
    }
    expiresAt = candidate;
  }

  return {
    ok: true,
    data: {
      code,
      type: form.type,
      value: Number(value.toFixed(2)),
      minOrderValue,
      maxUses,
      description: form.description.trim() || null,
      expiresAt,
    },
  };
}

export type StockAdjustmentValidation =
  | {
      ok: true;
      deltaGrams: number;
      reason: string;
      nextStockGrams: number;
      nextAvailableGrams: number;
      belowReserved: boolean;
      warning: string | null;
    }
  | { ok: false; error: string };

/**
 * Valida movimentação manual de filamento antes de gravar no livro-razão.
 */
export function validateStockAdjustment(
  material: Pick<Material, "stockGrams" | "reservedGrams">,
  deltaGrams: number,
  reason: string,
): StockAdjustmentValidation {
  if (!Number.isFinite(deltaGrams) || deltaGrams === 0) {
    return { ok: false, error: "Informe uma quantidade diferente de zero." };
  }

  const normalizedDelta = Math.round(deltaGrams);
  if (normalizedDelta === 0) {
    return { ok: false, error: "Informe pelo menos 1g para movimentar." };
  }

  const currentStock = Math.max(0, Number(material.stockGrams) || 0);
  const reserved = Math.max(0, Number(material.reservedGrams) || 0);
  const nextStockGrams = currentStock + normalizedDelta;

  if (nextStockGrams < 0) {
    return {
      ok: false,
      error: `Saída maior que o saldo físico (${currentStock}g).`,
    };
  }

  const nextAvailableGrams = nextStockGrams - reserved;
  const belowReserved = nextStockGrams < reserved;
  const trimmedReason = reason.trim();

  return {
    ok: true,
    deltaGrams: normalizedDelta,
    reason: trimmedReason || (normalizedDelta > 0 ? "Entrada de filamento" : "Ajuste de estoque"),
    nextStockGrams,
    nextAvailableGrams,
    belowReserved,
    warning: belowReserved
      ? `Atenção: o saldo físico (${nextStockGrams}g) ficará abaixo do reservado (${reserved}g).`
      : null,
  };
}
