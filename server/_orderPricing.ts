// ============================================================================
// RECÁLCULO DE TOTAL DE PEDIDO (fonte de verdade no servidor)
// ----------------------------------------------------------------------------
// Função PURA (sem I/O): recebe os itens do cliente e os registros de catálogo
// já carregados do Firestore, e recalcula preço unitário e total. O cliente
// NUNCA define preço — só quais itens e quantidades quer.
// ============================================================================

export interface SanitizedLineOptions {
  color?: string;
  colorHex?: string;
  finish?: string;
  material?: string;
}

export interface OrderLineInput {
  type: string;
  productId?: string;
  materialId?: string;
  quantity: number;
  options?: Record<string, unknown>;
}

export interface ProductRecord {
  basePrice: number;
  active?: boolean;
  name?: string;
  productionMaterial?: "PLA" | "SILK" | "PETG";
}

export interface MaterialRecord {
  priceMult?: number;
  name?: string;
}

export interface ComputedLine {
  productId: string;
  materialId: string | null;
  productionMaterial: "PLA" | "SILK" | "PETG";
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  options?: SanitizedLineOptions;
}

export type ComputeResult =
  { ok: true; lines: ComputedLine[]; total: number } | { ok: false; error: string };

export const MAX_ITEMS = 50;
export const MAX_QTY = 99;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function cleanOptionText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().slice(0, 80);
  return trimmed ? trimmed : undefined;
}

function sanitizeOptions(raw: unknown): SanitizedLineOptions | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  const color = cleanOptionText(record.color);
  const finish = cleanOptionText(record.finish);
  const material = cleanOptionText(record.material);
  const rawHex = typeof record.colorHex === "string" ? record.colorHex.trim() : "";
  const colorHex = HEX_COLOR_RE.test(rawHex) ? rawHex : undefined;

  if (!color && !finish && !material && !colorHex) return undefined;
  return {
    ...(color ? { color } : {}),
    ...(colorHex ? { colorHex } : {}),
    ...(finish ? { finish } : {}),
    ...(material ? { material } : {}),
  };
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeOrderTotal(
  items: OrderLineInput[],
  products: Map<string, ProductRecord>,
  _materials: Map<string, MaterialRecord>,
): ComputeResult {
  if (!Array.isArray(items) || items.length === 0) return { ok: false, error: "Pedido sem itens." };
  if (items.length > MAX_ITEMS) return { ok: false, error: "Itens demais no pedido." };

  const aggregated = new Map<string, ComputedLine>();
  const qtyByProduct = new Map<string, number>();

  for (const it of items) {
    if (!it || it.type !== "PRODUCT") return { ok: false, error: "Tipo de item não suportado." };
    const productId = it.productId;
    if (typeof productId !== "string" || !productId)
      return { ok: false, error: "Item sem productId." };

    const product = products.get(productId);
    if (!product) return { ok: false, error: `Produto não encontrado: ${productId}` };
    if (product.active === false) return { ok: false, error: `Produto indisponível: ${productId}` };

    const base = Number(product.basePrice);
    if (!Number.isFinite(base) || base <= 0)
      return { ok: false, error: `Preço inválido: ${productId}` };

    const requestedQty = Math.min(MAX_QTY, Math.max(1, Math.floor(Number(it.quantity) || 1)));
    const usedForProduct = qtyByProduct.get(productId) ?? 0;
    const remainingForProduct = Math.max(0, MAX_QTY - usedForProduct);
    if (remainingForProduct === 0) continue;
    const qty = Math.min(remainingForProduct, requestedQty);
    qtyByProduct.set(productId, usedForProduct + qty);

    // O produto tem preço e material de produção fixos. Qualquer materialId
    // legado enviado pelo cliente é ignorado para não alterar o valor.
    const materialId: string | null = null;
    const productionMaterial =
      product.productionMaterial === "SILK" || product.productionMaterial === "PETG"
        ? product.productionMaterial
        : "PLA";
    const unitPrice = round2(base);
    const options = sanitizeOptions(it.options);
    const optionsKey = options
      ? `${options.finish ?? ""}|${options.color ?? ""}|${options.colorHex ?? ""}|${options.material ?? ""}`
      : "";
    const lineKey = `${productId}::${optionsKey}`;

    const existing = aggregated.get(lineKey);
    if (existing) {
      const mergedQty = existing.quantity + qty;
      existing.quantity = mergedQty;
      existing.lineTotal = round2(existing.unitPrice * mergedQty);
    } else {
      aggregated.set(lineKey, {
        productId,
        materialId,
        productionMaterial,
        name: product.name ?? productId,
        quantity: qty,
        unitPrice,
        lineTotal: round2(unitPrice * qty),
        ...(options ? { options } : {}),
      });
    }
  }

  const lines = [...aggregated.values()];
  const total = round2(lines.reduce((s, l) => s + l.lineTotal, 0));
  if (total <= 0) return { ok: false, error: "Total inválido." };
  return { ok: true, lines, total };
}
