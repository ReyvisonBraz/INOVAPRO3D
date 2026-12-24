// Função serverless (Vercel) para criar pedido com o total recalculado no
// servidor. Espelha o endpoint Express em server.ts — na Vercel o runtime de
// produção são estas funções de api/, não o Express. Mantenha os dois em sincronia.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getAdminDb } from "../../server/firebaseAdmin.js";
import { createRequestContext } from "../../server/_observability/context.js";
import { sendApiError } from "../../server/_observability/http.js";
import { logEvent } from "../../server/_observability/logger.js";
import { createAuthoritativeOrder } from "../../server/_createOrder.js";
import { applyCatalogGuards } from "../../server/_middleware/vercelGuards.js";

// `userName`/`userEmail` chegam do cliente por compatibilidade, mas são
// deliberadamente IGNORADOS: a identidade gravada no pedido vem do token
// verificado.
interface CreateOrderPayload {
  items?: unknown;
  phone?: unknown;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const context = createRequestContext(req, "order-api", "create-order");
  res.setHeader("X-Correlation-Id", context.correlationId);

  const decodedToken = await applyCatalogGuards(req, res, context, {
    methods: ["POST"],
    rateLimit: { bucket: "orders-create", maxPerMinute: 10 },
    auth: "user",
  });
  if (!decodedToken) return;

  const body = (req.body ?? {}) as CreateOrderPayload;
  const result = await createAuthoritativeOrder({
    adminDb: getAdminDb(),
    uid: decodedToken.uid,
    decodedIdentity: decodedToken,
    items: body.items,
    phone: body.phone,
  });

  if (!result.ok) {
    sendApiError(res, context, result.error, result.logMeta);
    return;
  }

  logEvent("info", context, "Pedido criado", {
    orderId: result.data.orderId,
    userId: decodedToken.uid,
    itemCount: result.data.itemCount,
    paymentMethod: result.data.paymentMethod,
  });
  res.status(200).json({
    orderId: result.data.orderId,
    subtotal: result.data.subtotal,
    discount: result.data.discount,
    total: result.data.total,
  });
}
