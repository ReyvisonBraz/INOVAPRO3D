import dotenv from "dotenv";
// Variáveis fornecidas pelo processo/hospedagem têm precedência. Carregar o
// arquivo local primeiro também permite que ele sobrescreva o .env sem jamais
// trocar NODE_ENV=production por um valor salvo em disco.
dotenv.config({ path: ".env.local" });
dotenv.config();
import express from "express";
import { existsSync, readFileSync } from "node:fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { isTrustedCspDocument, parseCspReportPayload } from "./server/_cspReport.ts";
import { recordCspReports } from "./server/_cspReportRecorder.ts";
import { createAuthoritativeOrder } from "./server/_createOrder.ts";
import { escapeHtml } from "./server/_escapeHtml.ts";
import { proxyExternalImage } from "./server/_imageProxy.ts";
import { AppError } from "./server/_observability/appError.ts";
import { createRequestContext } from "./server/_observability/context.ts";
import { sendApiError } from "./server/_observability/http.ts";
import { logEvent } from "./server/_observability/logger.ts";
import { readModelMetadata } from "./server/_modelMetadata.ts";
import { getAdminDb, isAdminSdkConfigured } from "./server/firebaseAdmin.ts";
import { requireIdentity } from "./server/_middleware/expressGuards.ts";
import { checkRateLimit, clientIp } from "./server/_rateLimit.ts";
import { buildErrorReport } from "./server/_reportError.ts";
import {
  buildSitemapXml,
  siteBaseUrl,
  SITEMAP_STATIC_PATHS,
  type SitemapUrl,
} from "./server/_sitemap.ts";
import { sendEmail } from "./server/_email.ts";
import { orderConfirmationEmail } from "./server/_emailTemplates.ts";
import { extractSlicerImageWithGemini } from "./server/_slicerImage.ts";
import {
  buildOrderTelegramMessage,
  claimOrderNotification,
  loadOrderForNotification,
  resolveTrustedIdentity,
  resolveVerifiedEmail,
} from "./server/_orderNotification.ts";
import { resolveServerRuntime } from "./server/_serverRuntime.ts";
import { sendTelegram } from "./server/_telegram.ts";
import {
  buildCspPolicy,
  CSP_HEADER_NAME,
  CSP_REPORT_PATH,
  reportingEndpointsHeader,
} from "./shared/security/cspPolicy.ts";

const ORDER_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const PAYMENT_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

// ── Rate limiter compartilhado (persistido no Firestore) ───────────────────
function rateLimit(maxPerMinute: number) {
  return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const { allowed, retryAfterSeconds } = await checkRateLimit(
      req.path,
      clientIp(req),
      maxPerMinute,
    );
    if (!allowed) {
      res.setHeader("Retry-After", String(retryAfterSeconds || 60));
      res.status(429).json({ error: "Muitas requisições. Tente novamente em instantes." });
      return;
    }
    next();
  };
}

async function startServer() {
  const app = express();
  app.disable("x-powered-by");

  const PORT = Number(process.env.PORT) || 3000;
  const distPath = path.join(process.cwd(), "dist");
  const runtime = resolveServerRuntime({
    nodeEnv: process.env.NODE_ENV,
    serveStatic: process.env.SERVE_STATIC,
    args: process.argv.slice(2),
    distExists: existsSync(path.join(distPath, "index.html")),
  });

  // Mantém bibliotecas e diagnósticos alinhados ao modo efetivo.
  process.env.NODE_ENV = runtime.mode;
  console.log(`[runtime] modo=${runtime.mode} origem=${runtime.source}`);
  runtime.warnings.forEach((warning) => console.warn(`[runtime] aviso: ${warning}`));

  // Headers base aplicados antes de todas as rotas (/api/*, /sitemap.xml e SPA).
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(self)");
    if (runtime.isProduction) {
      res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
    }
    next();
  });

  app.post(
    "/api/calculator/extract-slicer",
    rateLimit(12),
    async (req, res, next) => {
      const identity = await requireIdentity(req, res, { auth: "admin" });
      if (identity === false) return;
      next();
    },
    express.json({ limit: "5mb" }),
    async (req, res) => {
      const imageData = typeof req.body?.imageData === "string" ? req.body.imageData : "";
      const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType : "";
      if (
        !imageData ||
        imageData.length > 4_000_000 ||
        !["image/png", "image/jpeg", "image/webp"].includes(mimeType)
      ) {
        res.status(400).json({ error: "Imagem inválida ou muito grande." });
        return;
      }
      try {
        res.json(await extractSlicerImageWithGemini({ imageData, mimeType }));
      } catch (error) {
        if (error instanceof Error && error.message === "GEMINI_NOT_CONFIGURED") {
          res.status(503).json({ error: "Leitura de imagem ainda não configurada no servidor." });
          return;
        }
        console.error("[extract-slicer] falha na leitura:", error);
        res.status(502).json({ error: "Não foi possível interpretar o recorte. Tente novamente." });
      }
    },
  );

  // Esta rota vem antes do parser JSON global para impor um limite próprio e
  // aceitar os media types específicos de CSP.
  app.post(
    CSP_REPORT_PATH,
    rateLimit(60),
    (req, res, next) => {
      const contentType = req.headers["content-type"]?.split(";", 1)[0].toLowerCase();
      if (
        !contentType ||
        !["application/csp-report", "application/reports+json", "application/json"].includes(
          contentType,
        )
      ) {
        res.status(415).end();
        return;
      }
      next();
    },
    express.json({
      limit: "32kb",
      type: ["application/csp-report", "application/reports+json", "application/json"],
    }),
    async (req, res) => {
      const context = createRequestContext(req, "security", "csp-report");
      res.setHeader("Cache-Control", "no-store");
      const reports = parseCspReportPayload(req.body);
      if (reports.length === 0) {
        res.status(400).end();
        return;
      }

      const additionalHosts = [
        process.env.APP_URL,
        process.env.VERCEL_URL,
        ...(!runtime.isProduction ? ["localhost", "127.0.0.1"] : []),
      ].filter((value): value is string => !!value);
      const trustedReports = reports.filter((report) =>
        isTrustedCspDocument(report, additionalHosts),
      );
      if (trustedReports.length > 0) await recordCspReports(trustedReports, context);
      res.status(204).end();
    },
  );

  app.use(express.json());

  // ── Criação de pedido com preço recalculado no servidor ───────────────────
  app.post("/api/orders/create", rateLimit(10), async (req, res) => {
    const context = createRequestContext(req, "order-api", "create-order");
    res.setHeader("X-Correlation-Id", context.correlationId);

    const auth = await requireIdentity(req, res, { auth: "user" });
    if (!auth) return;

    const body = (req.body ?? {}) as { items?: unknown; phone?: unknown };
    const result = await createAuthoritativeOrder({
      adminDb: getAdminDb(),
      uid: auth.uid,
      decodedIdentity: auth,
      items: body.items,
      phone: body.phone,
    });

    if (!result.ok) {
      sendApiError(res, context, result.error, result.logMeta);
      return;
    }

    logEvent("info", context, "Pedido criado", {
      orderId: result.data.orderId,
      userId: auth.uid,
      itemCount: result.data.itemCount,
      paymentMethod: result.data.paymentMethod,
    });
    res.status(200).json({
      orderId: result.data.orderId,
      subtotal: result.data.subtotal,
      discount: result.data.discount,
      total: result.data.total,
    });
  });

  // ── New order notification ─────────────────────────────────────────────────
  app.post("/api/notify/new-order", rateLimit(5), async (req, res) => {
    const auth = await requireIdentity(req, res, { auth: "user" });
    if (!auth) return;

    const adminDb = getAdminDb();
    const identity = await resolveTrustedIdentity(adminDb, auth.uid, auth);
    const lookup = await loadOrderForNotification(adminDb, req.body?.orderId, {
      uid: auth.uid,
      ...identity,
    });
    if (!lookup.ok) {
      res.status(lookup.status).json({ error: lookup.error });
      return;
    }
    const order = lookup.data;

    const claimed = await claimOrderNotification(adminDb, order.orderId);
    if (!claimed) {
      res.status(200).json({ ok: true, sent: false, alreadySent: true });
      return;
    }

    const appUrl = process.env.APP_URL || "https://www.inovapro3d.com.br";
    await sendTelegram(buildOrderTelegramMessage(order, appUrl));

    if (order.customerEmail) {
      const mail = orderConfirmationEmail({
        orderId: order.orderId,
        customerName: order.customerName,
        total: order.total,
        paymentMethod: order.paymentMethod,
        appUrl,
      });
      await sendEmail({
        to: order.customerEmail,
        toName: order.customerName,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      });
    }

    res.status(200).json({ ok: true, sent: true });
  });

  // ── Mercado Pago - Process Payment ─────────────────────────────────────────
  app.post("/api/mercadopago/process-payment", rateLimit(10), async (req, res) => {
    const context = createRequestContext(req, "payment-api", "create-pix");
    res.setHeader("X-Correlation-Id", context.correlationId);

    if (process.env.MERCADOPAGO_ENABLED !== "true") {
      sendApiError(
        res,
        context,
        new AppError("PAYMENT_CONFIGURATION_ERROR", {
          technicalMessage: "Integração Mercado Pago desabilitada",
        }),
      );
      return;
    }

    if (!isAdminSdkConfigured()) {
      sendApiError(
        res,
        context,
        new AppError("PAYMENT_CONFIGURATION_ERROR", {
          technicalMessage: "Firebase Admin SDK não configurado",
        }),
      );
      return;
    }

    const auth = await requireIdentity(req, res, { auth: "user", requireAdminSdk: false });
    if (!auth) return;

    const { orderId, paymentMethod = "pix" } = (req.body ?? {}) as {
      orderId?: string;
      paymentMethod?: "pix";
    };

    if (!orderId || !ORDER_ID_RE.test(orderId) || paymentMethod !== "pix") {
      sendApiError(
        res,
        context,
        new AppError("INVALID_REQUEST", {
          technicalMessage: "orderId inválido/ausente ou paymentMethod diferente de pix",
        }),
      );
      return;
    }

    try {
      const { processPayment } = await import("./server/mercadopago/_service.js");
      const result = await processPayment({
        orderId,
        paymentMethod,
        userId: auth.uid,
        verifiedPayerEmail: resolveVerifiedEmail(auth) ?? undefined,
        context,
      });

      if (!result.success) {
        sendApiError(
          res,
          context,
          new AppError(result.errorCode ?? "PAYMENT_PROCESSING_FAILED", {
            technicalMessage: result.error,
            details: result.errorDetails,
          }),
          { orderId },
        );
        return;
      }

      logEvent("info", context, "Pagamento processado com sucesso", {
        orderId,
        paymentId: result.paymentId,
        status: result.status,
      });
      res.status(200).json({
        success: true,
        paymentId: result.paymentId,
        status: result.status,
        statusDetail: result.statusDetail,
        qrCodeBase64: result.qrCodeBase64,
        qrCodeUrl: result.qrCodeUrl,
        pixCode: result.pixCode,
        expiresAt: result.expiresAt,
        attemptNumber: result.attemptNumber,
      });
    } catch (error) {
      sendApiError(
        res,
        context,
        new AppError("PAYMENT_PROCESSING_FAILED", {
          cause: error,
          technicalMessage: "Falha inesperada ao processar o pagamento",
        }),
        { orderId },
      );
    }
  });

  // ── Mercado Pago - Webhook ─────────────────────────────────────────────────
  app.post("/api/mercadopago/webhook", rateLimit(120), async (req, res) => {
    const context = createRequestContext(req, "payment-webhook", "receive-notification");
    res.setHeader("X-Correlation-Id", context.correlationId);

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

    const queryDataId = req.query["data.id"];
    const rawPaymentId =
      (Array.isArray(queryDataId) ? queryDataId[0] : queryDataId) ?? req.body?.data?.id ?? "";
    const paymentId = String(rawPaymentId).trim();
    if (!paymentId || !PAYMENT_ID_RE.test(paymentId)) {
      logEvent("info", context, "Notificação sem pagamento válido ignorada", {
        action: req.body?.action,
        type: req.body?.type,
      });
      res
        .status(200)
        .json({ received: true, outcome: "ignored", correlationId: context.correlationId });
      return;
    }

    const { validateWebhookSignature } = await import("./server/mercadopago/_webhook.js");
    const validation = validateWebhookSignature({
      signature: req.header("x-signature"),
      requestId: req.header("x-request-id"),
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
      const { processPaymentWebhook } = await import("./server/mercadopago/_webhookService.js");
      const outcome = await processPaymentWebhook({
        paymentId,
        action: req.body?.action,
        type: req.body?.type,
        context,
      });
      const level =
        outcome === "amount_mismatch" || outcome === "currency_mismatch"
          ? "error"
          : outcome === "ignored_stale"
            ? "warn"
            : "info";
      logEvent(level, context, "Webhook processado", { paymentId, outcome });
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
  });

  // ── Mercado Pago - Payment Status ──────────────────────────────────────────
  app.get("/api/mercadopago/payment-status", rateLimit(30), async (req, res) => {
    const context = createRequestContext(req, "payment-api", "get-payment-status");
    res.setHeader("X-Correlation-Id", context.correlationId);

    if (!isAdminSdkConfigured()) {
      sendApiError(
        res,
        context,
        new AppError("PAYMENT_CONFIGURATION_ERROR", {
          technicalMessage: "Firebase Admin SDK não configurado",
        }),
      );
      return;
    }

    const auth = await requireIdentity(req, res, { auth: "user", requireAdminSdk: false });
    if (!auth) return;

    const rawOrderId = req.query.orderId;
    const orderId = Array.isArray(rawOrderId) ? rawOrderId[0] : rawOrderId;
    if (!orderId || typeof orderId !== "string" || !ORDER_ID_RE.test(orderId)) {
      sendApiError(
        res,
        context,
        new AppError("INVALID_REQUEST", { technicalMessage: "orderId ausente ou inválido" }),
      );
      return;
    }

    try {
      const orderDoc = await getAdminDb().collection("orders").doc(orderId).get();
      if (!orderDoc.exists) {
        sendApiError(res, context, new AppError("ORDER_NOT_FOUND"), { orderId });
        return;
      }

      const order = orderDoc.data()!;
      if (order.userId !== auth.uid) {
        sendApiError(res, context, new AppError("FORBIDDEN"), { orderId, userId: auth.uid });
        return;
      }

      res.status(200).json({
        orderId,
        paymentStatus: order.paymentStatus || "NOT_STARTED",
        paymentProvider: order.paymentProvider || "manual",
        paymentProviderStatus: order.paymentProviderStatus,
        paymentProviderStatusDetail: order.paymentProviderStatusDetail,
        paymentMethod: order.paymentMethod,
        paidAt: order.paidAt,
        paymentUpdatedAt: order.paymentUpdatedAt,
      });
    } catch (error) {
      sendApiError(
        res,
        context,
        new AppError("PAYMENT_PROCESSING_FAILED", {
          cause: error,
          technicalMessage: "Falha ao consultar o pedido no Firestore",
        }),
        { orderId },
      );
    }
  });

  // ── Relato de erro (automático + reportado pelo usuário) ───────────────────
  app.post("/api/report-error", rateLimit(20), async (req, res) => {
    try {
      const { valid, data, telegramText } = buildErrorReport(req.body || {});
      if (!valid) {
        res.status(400).json({ id: null, error: "Relato vazio." });
        return;
      }
      let id: string | null = null;
      if (isAdminSdkConfigured()) {
        try {
          const ref = await getAdminDb().collection("errorReports").add(data);
          id = ref.id;
        } catch (err) {
          console.error("[report-error] falha ao gravar no Firestore:", err);
        }
      }
      await sendTelegram(telegramText + (id ? `🔑 <code>${escapeHtml(id)}</code>` : ""));
      res.status(200).json({ id });
    } catch {
      res.status(200).json({ id: null });
    }
  });

  // ── Sitemap dinâmico (produtos + rotas estáticas) ──────────────────────────
  app.get("/sitemap.xml", async (_req, res) => {
    const base = siteBaseUrl();
    const urls: SitemapUrl[] = SITEMAP_STATIC_PATHS.map((p) => ({ loc: base + p }));
    try {
      if (isAdminSdkConfigured()) {
        const snap = await getAdminDb().collection("products").get();
        snap.forEach((doc) => {
          const d = doc.data() as { active?: boolean; updatedAt?: { toDate?: () => Date } };
          if (d.active === false) return;
          let lastmod: string | undefined;
          try {
            lastmod = d.updatedAt?.toDate?.().toISOString();
          } catch {
            /* ignora */
          }
          urls.push({ loc: `${base}/produto/${doc.id}`, lastmod });
        });
      }
    } catch (err) {
      console.error("[sitemap] falha ao listar produtos:", err);
    }
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.send(buildSitemapXml(urls));
  });

  // Status and diagnostics endpoint.
  app.get("/api/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      status: "online",
      timestamp: new Date().toISOString(),
      environment: runtime.mode,
      checks: {
        firebase: "pending",
        storage: "online",
        runtime: "express",
      },
    });
  });

  // Proxy external images (admin-only, SSRF-safe, raster-only).
  app.get("/api/proxy-image", rateLimit(60), async (req, res) => {
    const auth = await requireIdentity(req, res, { auth: "admin" });
    if (!auth) return;

    const rawUrl = typeof req.query.url === "string" ? req.query.url : "";
    const result = await proxyExternalImage(rawUrl);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.setHeader("Content-Type", result.contentType);
    res.setHeader("Cache-Control", "private, max-age=300");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status(200).send(result.body);
  });

  // Admin-only model metadata import.
  app.get("/api/model-metadata", rateLimit(20), async (req, res) => {
    const auth = await requireIdentity(req, res, { auth: "admin" });
    if (!auth) return;
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";

    try {
      const result = await readModelMetadata(rawUrl);
      res.status(result.status).json(result.body);
    } catch {
      res.status(400).json({
        error: "Nao foi possivel importar este link.",
      });
    }
  });

  if (!runtime.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Paridade com vercel.json para quando o app é auto-hospedado (npm start).
    const cspPolicy = buildCspPolicy(readFileSync(path.join(distPath, "index.html"), "utf8"));
    let reportingEndpoint = reportingEndpointsHeader();
    try {
      if (process.env.APP_URL) {
        reportingEndpoint = reportingEndpointsHeader(
          new URL(CSP_REPORT_PATH, process.env.APP_URL).href,
        );
      }
    } catch {
      console.warn("[csp] APP_URL não é um endpoint HTTPS válido; usando o coletor de produção.");
    }
    app.use((_req, res, next) => {
      res.setHeader("Reporting-Endpoints", reportingEndpoint);
      res.setHeader(CSP_HEADER_NAME, cspPolicy);
      next();
    });
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          if (
            filePath.includes(`${path.sep}assets${path.sep}`) ||
            filePath.includes(`${path.sep}catalogo${path.sep}`)
          ) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
          }
        },
      }),
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `INOVAPRO3D server running at http://localhost:${PORT} (${runtime.mode}, ${runtime.source})`,
    );
  });
}

startServer().catch((error) => {
  console.error("[startup] Não foi possível iniciar o servidor:", error);
  process.exitCode = 1;
});
