import { isAllowedImportHost } from "./_modelMetadata.js";
import { safeFetch, SafeFetchError } from "./_safeFetch.js";

const DEFAULT_EXTRA_HOSTS =
  "bblmw.com,bblmw.cn,thingiverse.com,printables.com,prusa3d.com,cults3d.com,myminifactory.com";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (isAllowedImportHost(host)) return true;
  const extras = (process.env.IMAGE_PROXY_ALLOWED_HOSTS || DEFAULT_EXTRA_HOSTS)
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return extras.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export type ImageProxyResult =
  { ok: true; contentType: string; body: Buffer } | { ok: false; status: number; error: string };

function normalizeContentType(header: string | null): string {
  return (header || "").split(";", 1)[0].trim().toLowerCase();
}

export async function proxyExternalImage(rawUrl: string): Promise<ImageProxyResult> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, status: 400, error: "url obrigatória" };
  }

  try {
    const result = await safeFetch(trimmed, {
      isAllowedHost: isAllowedImageHost,
      maxBytes: MAX_IMAGE_BYTES,
      timeoutMs: 8000,
      maxRedirects: 3,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; INOVAPRO3D/1.0; +https://www.inovapro3d.com.br)",
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5",
      },
      validateResponse(response) {
        if (!response.ok) {
          throw new SafeFetchError("UPSTREAM_ERROR", "upstream error", 502);
        }
        const mime = normalizeContentType(response.headers.get("content-type"));
        if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
          throw new SafeFetchError("UPSTREAM_ERROR", "Formato de imagem não suportado.", 415);
        }
      },
    });

    const contentType = normalizeContentType(result.headers.get("content-type")) || "image/jpeg";
    return { ok: true, contentType, body: result.body };
  } catch (err) {
    if (err instanceof SafeFetchError) {
      return { ok: false, status: err.status, error: err.message };
    }
    return { ok: false, status: 502, error: "Erro ao buscar imagem." };
  }
}
