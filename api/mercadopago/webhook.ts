import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAdminSdkConfigured } from "../../server/firebaseAdmin.js";
import { AppError } from "../../server/_observability/appError.js";
import { createRequestContext } from "../../server/_observability/context.js";
import { sendApiError } from "../../server/_observability/http.js";
import { logEvent } from "../../server/_observability/logger.js";
import { applyCatalogGuards } from "../../server/_middleware/vercelGuards.js";
import { validateWebhookSignature } from "../../server/mercadopago/_webhook.js";
import { processPaymentWebhook } from "../../server/mercadopago/_webhookService.js";

interface MercadoPagoWebhookPayload {
  action?: string;
  data?: { id?: string | number };
  type?: string;
}

const PAYMENT_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

function firstHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const context = createRequestContext(req, "payment-webhook", "receive-notification");
  res.setHeader("X-Correlation-Id", context.correlationId);

  const allowed = await applyCatalogGuards(req, res, context, {
    methods: ["POST"],
    rateLimit: { bucket: "mp-webhook", maxPerMinute: 120 },
  });
  if (allowed === false) return;

  if (!isAdminSdkConfigured()) {
    sendApiError(
      res,
      context,
      new AppError("PAYMENT_CONFIGURATION_ERROR", {
        technicalMessage: "Firebase Admin SDK não configurado para o webhook",
      }),
    );
    return;
  }

  const payload = (req.body ?? {}) as MercadoPagoWebhookPayload;
  const queryDataId = req.query["data.id"];
  const rawPaymentId =
    (Array.isArray(queryDataId) ? queryDataId[0] : queryDataId) ?? payload.data?.id ?? "";
  const paymentId = String(rawPaymentId).trim();
  if (!paymentId || !PAYMENT_ID_RE.test(paymentId)) {
    // Eventos sem pagamento ou com ID inválido não pertencem a este endpoint,
    // mas retornamos 200 para evitar novas tentativas desnecessárias.
    logEvent("info", context, "Notificação sem pagamento válido ignorada", {
      action: payload.action,
      type: payload.type,
    });
    res
      .status(200)
      .json({ received: true, outcome: "ignored", correlationId: context.correlationId });
    return;
  }

  const validation = validateWebhookSignature({
    signature: firstHeader(req.headers["x-signature"]),
    requestId: firstHeader(req.headers["x-request-id"]),
    dataId: paymentId,
    secret: process.env.MERCADOPAGO_WEBHOOK_SECRET,
  });
  if (!validation.valid) {
    sendApiError(
      res,
      context,
      new AppError("WEBHOOK_SIGNATURE_INVALID", {
        technicalMessage: "Assinatura da notificação inválida",
        details: { reason: validation.reason },
      }),
      { paymentId },
    );
    return;
  }

  try {
    const outcome = await processPaymentWebhook({
      paymentId,
      action: payload.action,
      type: payload.type,
      context,
    });
    const level =
      outcome === "amount_mismatch" || outcome === "currency_mismatch"
        ? "error"
        : outcome === "ignored_stale"
          ? "warn"
          : "info";
    logEvent(level, context, "Webhook processado", {
      paymentId,
      outcome,
    });
    res.status(200).json({ received: true, outcome, correlationId: context.correlationId });
  } catch (error) {
    sendApiError(
      res,
      context,
      new AppError("PAYMENT_PROCESSING_FAILED", {
        cause: error,
        technicalMessage: "Falha ao processar notificação de pagamento",
      }),
      { paymentId },
    );
  }
}
