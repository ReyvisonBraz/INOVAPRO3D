import type { VercelRequest, VercelResponse } from "@vercel/node";
import { buildErrorReport } from "../server/_reportError.js";
import { escapeHtml } from "../server/_escapeHtml.js";
import { sendTelegram } from "../server/_telegram.js";
import { getAdminDb, isAdminSdkConfigured } from "../server/firebaseAdmin.js";
import { applyLegacyGuards } from "../server/_middleware/vercelGuards.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // A rota é anônima por necessidade (erro acontece para visitante deslogado
  // também), e sem limite era possível gravar em `errorReports` e disparar o
  // Telegram operacional em laço, sem token nem header algum. Mesmo teto do
  // espelho em server.ts — o único lugar que já tinha essa proteção.
  const identity = await applyLegacyGuards(req, res, {
    methods: ["POST"],
    rateLimit: { bucket: "report-error", maxPerMinute: 20 },
  });
  if (identity === false) return;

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
    // Relato de erro nunca deve falhar de forma barulhenta.
    res.status(200).json({ id: null });
  }
}
