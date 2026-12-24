import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createRequestContext } from "../server/_observability/context.js";
import { applyCatalogGuards } from "../server/_middleware/vercelGuards.js";
import { proxyExternalImage } from "../server/_imageProxy.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const context = createRequestContext(req, "image-proxy", "fetch-image");
  res.setHeader("X-Correlation-Id", context.correlationId);

  const identity = await applyCatalogGuards(req, res, context, {
    methods: ["GET"],
    rateLimit: { bucket: "proxy-image", maxPerMinute: 60 },
    auth: "admin",
  });
  if (!identity) return;

  const raw = req.query.url;
  const url = Array.isArray(raw) ? raw[0] : typeof raw === "string" ? raw : "";
  const result = await proxyExternalImage(url);

  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  res.setHeader("Content-Type", result.contentType);
  res.setHeader("Cache-Control", "private, max-age=300");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(200).send(result.body);
}
