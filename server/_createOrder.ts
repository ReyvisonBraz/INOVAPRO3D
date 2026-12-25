// Lógica compartilhada de criação de pedido entre Express (server.ts) e Vercel
// Serverless (api/orders/create.ts). Garante paridade de validação, leitura de
// `productsInternal` (pós-Onda 5), clamp do desconto Pix e envelope de erro.

import type { Firestore } from "firebase-admin/firestore";
import { AppError } from "./_observability/appError.js";
import {
  computeOrderTotal,
  MAX_ITEMS,
  type MaterialRecord,
  type OrderLineInput,
  type ProductRecord,
} from "./_orderPricing.js";
import { calculatePixTotal, DEFAULT_PIX_DISCOUNT_PERCENT } from "../shared/commercePricing.js";
import { resolveTrustedIdentity, type DecodedIdentity } from "./_orderNotification.js";

const DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export interface CreateOrderCommand {
  adminDb: Firestore;
  uid: string;
  decodedIdentity: DecodedIdentity;
  items: unknown;
  phone: unknown;
}

export interface CreateOrderSuccess {
  orderId: string;
  subtotal: number;
  discount: number;
  total: number;
  itemCount: number;
  paymentMethod: "pix" | "manual";
}

export type CreateOrderResult =
  | { ok: true; data: CreateOrderSuccess }
  | { ok: false; error: AppError; logMeta?: Record<string, unknown> };

function clampDiscountPercent(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PIX_DISCOUNT_PERCENT;
  return Math.min(100, Math.max(0, value));
}

export async function createAuthoritativeOrder({
  adminDb,
  uid,
  decodedIdentity,
  items: rawItems,
  phone: rawPhone,
}: CreateOrderCommand): Promise<CreateOrderResult> {
  const items = Array.isArray(rawItems) ? (rawItems as OrderLineInput[]) : [];
  if (items.length === 0) {
    return {
      ok: false,
      error: new AppError("INVALID_REQUEST", {
        technicalMessage: "Pedido sem itens.",
        details: { itemCount: 0 },
      }),
    };
  }
  // Valida teto de linhas ANTES de consultar o Firestore para evitar
  // amplificação de leituras por payload inflado.
  if (items.length > MAX_ITEMS) {
    return {
      ok: false,
      error: new AppError("INVALID_REQUEST", {
        technicalMessage: "Itens demais no pedido.",
        details: { itemCount: items.length },
      }),
    };
  }

  const productIds = [
    ...new Set(
      items
        .filter((i) => i?.type === "PRODUCT" && typeof i.productId === "string" && i.productId)
        .map((i) => i.productId as string),
    ),
  ];
  for (const id of productIds) {
    if (!DOC_ID_RE.test(id)) {
      return {
        ok: false,
        error: new AppError("INVALID_REQUEST", {
          technicalMessage: `productId inválido: ${id}`,
        }),
      };
    }
  }

  const products = new Map<string, ProductRecord>();
  const materials = new Map<string, MaterialRecord>();
  try {
    await Promise.all(
      productIds.map(async (id) => {
        // Pós-Onda 5, `productionMaterial` mora em `productsInternal/{id}`.
        const [publicSnap, internalSnap] = await Promise.all([
          adminDb.collection("products").doc(id).get(),
          adminDb.collection("productsInternal").doc(id).get(),
        ]);
        if (publicSnap.exists) {
          const publicData = publicSnap.data()!;
          const internalData = internalSnap.exists ? internalSnap.data() : undefined;
          products.set(id, {
            basePrice: Number(publicData.basePrice),
            active: publicData.active,
            name: publicData.name,
            productionMaterial: internalData?.productionMaterial ?? publicData.productionMaterial,
          });
        }
      }),
    );
  } catch (error) {
    return {
      ok: false,
      error: new AppError("ORDER_CREATION_FAILED", {
        cause: error,
        technicalMessage: "Falha ao carregar catálogo para criar pedido",
      }),
      logMeta: { productCount: productIds.length },
    };
  }

  const pricingResult = computeOrderTotal(items, products, materials);
  if (!pricingResult.ok) {
    return {
      ok: false,
      error: new AppError("INVALID_REQUEST", {
        technicalMessage: pricingResult.error,
        details: { itemCount: items.length },
      }),
    };
  }

  try {
    const mercadoPagoEnabled = process.env.MERCADOPAGO_ENABLED === "true";
    let pixDiscountPercent = DEFAULT_PIX_DISCOUNT_PERCENT;
    if (mercadoPagoEnabled) {
      const pricingSnapshot = await adminDb.collection("settings").doc("pricing").get();
      const configuredPercent = Number(pricingSnapshot.data()?.pixDiscountPct);
      if (Number.isFinite(configuredPercent)) {
        pixDiscountPercent = clampDiscountPercent(configuredPercent);
      }
    }
    const totals = mercadoPagoEnabled
      ? calculatePixTotal(pricingResult.total, pixDiscountPercent)
      : { subtotal: pricingResult.total, discount: 0, total: pricingResult.total };

    const orderItems = pricingResult.lines.map((l) => ({
      id: l.materialId ? `${l.productId}-${l.materialId}` : l.productId,
      productId: l.productId,
      materialId: l.materialId,
      productionMaterial: l.productionMaterial,
      name: l.name,
      price: l.unitPrice,
      quantity: l.quantity,
      type: "PRODUCT",
      ...(l.options ? { options: l.options } : {}),
    }));

    const identity = await resolveTrustedIdentity(adminDb, uid, decodedIdentity);
    const phone = typeof rawPhone === "string" ? rawPhone.slice(0, 32) : null;
    const paymentMethod: "pix" | "manual" = mercadoPagoEnabled ? "pix" : "manual";

    const ref = await adminDb.collection("orders").add({
      userId: uid,
      userName: identity.name,
      userEmail: identity.email,
      phone,
      items: orderItems,
      subtotal: totals.subtotal,
      discount: totals.discount,
      pixDiscountPercent: mercadoPagoEnabled ? pixDiscountPercent : 0,
      total: totals.total,
      shippingRate: 0,
      couponCode: null,
      couponDiscount: null,
      shippingAddress: null,
      status: "PENDING_PAYMENT",
      paymentStatus: "NOT_STARTED",
      paymentMethod,
      paymentProvider: mercadoPagoEnabled ? "mercadopago" : "manual",
      createdAt: new Date(),
    });

    return {
      ok: true,
      data: {
        orderId: ref.id,
        ...totals,
        itemCount: orderItems.length,
        paymentMethod,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: new AppError("ORDER_CREATION_FAILED", {
        cause: error,
        technicalMessage: "Falha ao persistir o pedido",
      }),
      logMeta: { userId: uid, itemCount: items.length },
    };
  }
}
