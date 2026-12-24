import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_MAX_REDIRECTS = 3;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;

export type SafeFetchErrorCode =
  | "INVALID_URL"
  | "PROTOCOL_NOT_ALLOWED"
  | "HOST_NOT_ALLOWED"
  | "PRIVATE_ADDRESS"
  | "DNS_FAILED"
  | "TOO_MANY_REDIRECTS"
  | "PAYLOAD_TOO_LARGE"
  | "TIMEOUT"
  | "UPSTREAM_ERROR";

export class SafeFetchError extends Error {
  readonly code: SafeFetchErrorCode;
  readonly status: number;

  constructor(code: SafeFetchErrorCode, message: string, status: number) {
    super(message);
    this.name = "SafeFetchError";
    this.code = code;
    this.status = status;
  }
}

export interface LookupResult {
  address: string;
  family: number;
}

export interface SafeFetchOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRedirects?: number;
  maxBytes?: number;
  isAllowedHost?: (hostname: string) => boolean;
  /** Rejeita antes de baixar o corpo (ex.: status HTTP ou Content-Type). */
  validateResponse?: (response: Response, finalUrl: string) => void;
  /** Injetável em testes unitários. */
  lookupFn?: (hostname: string) => Promise<LookupResult[]>;
  /** Injetável em testes unitários. */
  fetchFn?: typeof fetch;
}

export interface SafeFetchResult {
  status: number;
  ok: boolean;
  headers: Headers;
  finalUrl: string;
  body: Buffer;
}

function parseIpv4(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return nums;
}

function isPrivateIpv4(ip: string): boolean {
  const octets = parseIpv4(ip);
  if (!octets) return true;
  const [a, b, c] = octets;

  if (a === 0) return true; // 0.0.0.0/8 (unspecified)
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // 192.0.0.0/24, TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmark)
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast (224/4) & reserved/broadcast (240/4)

  return false;
}

function expandIpv6(ip: string): number[] | null {
  const clean = ip.toLowerCase().split("%")[0];
  let work = clean;

  // Converte sufixo IPv4 embutido (ex.: ::ffff:127.0.0.1) em dois grupos hex.
  const lastColon = work.lastIndexOf(":");
  if (lastColon !== -1 && work.slice(lastColon + 1).includes(".")) {
    const v4 = parseIpv4(work.slice(lastColon + 1));
    if (!v4) return null;
    const high = ((v4[0] << 8) | v4[1]).toString(16);
    const low = ((v4[2] << 8) | v4[3]).toString(16);
    work = `${work.slice(0, lastColon + 1)}${high}:${low}`;
  }

  const sides = work.split("::");
  if (sides.length > 2) return null;

  const left = sides[0] ? sides[0].split(":").filter(Boolean) : [];
  const right = sides.length === 2 && sides[1] ? sides[1].split(":").filter(Boolean) : [];
  const missing = 8 - left.length - right.length;
  if (sides.length === 1 && missing !== 0) return null;
  if (sides.length === 2 && missing < 0) return null;

  const groups = [...left, ...Array<string>(Math.max(0, missing)).fill("0"), ...right];
  if (groups.length !== 8) return null;

  const nums = groups.map((g) => parseInt(g, 16));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 0xffff)) return null;
  return nums;
}

function isPrivateIpv6(ip: string): boolean {
  const g = expandIpv6(ip);
  if (!g) return true;

  const allZeroPrefix = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0;
  // :: (unspecified) e ::1 (loopback)
  if (allZeroPrefix && g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
  // ::ffff:0:0/96 (IPv4-mapped)
  if (allZeroPrefix && g[5] === 0xffff) {
    const v4 = `${(g[6] >> 8) & 0xff}.${g[6] & 0xff}.${(g[7] >> 8) & 0xff}.${g[7] & 0xff}`;
    return isPrivateIpv4(v4);
  }
  // 64:ff9b::/96 (NAT64)
  if (g[0] === 0x0064 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) {
    const v4 = `${(g[6] >> 8) & 0xff}.${g[6] & 0xff}.${(g[7] >> 8) & 0xff}.${g[7] & 0xff}`;
    return isPrivateIpv4(v4);
  }
  // fc00::/7 (ULA)
  if ((g[0] & 0xfe00) === 0xfc00) return true;
  // fe80::/10 (link-local)
  if ((g[0] & 0xffc0) === 0xfe80) return true;
  // ff00::/8 (multicast)
  if ((g[0] & 0xff00) === 0xff00) return true;
  // 2001:db8::/32 (documentation)
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true;

  return false;
}

export function isPrivateOrReservedIp(rawAddress: string): boolean {
  const addr = rawAddress.replace(/^\[|\]$/g, "").trim();
  const family = isIP(addr);
  if (family === 4) return isPrivateIpv4(addr);
  if (family === 6) return isPrivateIpv6(addr);
  return true;
}

export function validateSafeUrl(
  rawUrl: string,
  isAllowedHost?: (hostname: string) => boolean,
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new SafeFetchError("INVALID_URL", "URL inválida.", 400);
  }
  if (parsed.protocol !== "https:") {
    throw new SafeFetchError("PROTOCOL_NOT_ALLOWED", "Apenas URLs HTTPS são permitidas.", 400);
  }
  if (parsed.username || parsed.password) {
    throw new SafeFetchError("INVALID_URL", "Credenciais na URL não são permitidas.", 400);
  }
  if (isAllowedHost && !isAllowedHost(parsed.hostname)) {
    throw new SafeFetchError("HOST_NOT_ALLOWED", "Host não permitido.", 403);
  }
  return parsed;
}

async function assertPublicHost(
  hostname: string,
  lookupFn: (hostname: string) => Promise<LookupResult[]>,
): Promise<void> {
  const bareHost = hostname.replace(/^\[|\]$/g, "");
  if (isIP(bareHost)) {
    if (isPrivateOrReservedIp(bareHost)) {
      throw new SafeFetchError("PRIVATE_ADDRESS", "Endereço de rede não permitido.", 403);
    }
    return;
  }

  let results: LookupResult[];
  try {
    results = await lookupFn(bareHost);
  } catch {
    throw new SafeFetchError("DNS_FAILED", "Não foi possível resolver o endereço do host.", 502);
  }
  if (!results.length) {
    throw new SafeFetchError("DNS_FAILED", "Host sem registros DNS válidos.", 502);
  }
  for (const record of results) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new SafeFetchError("PRIVATE_ADDRESS", "Endereço de rede não permitido.", 403);
    }
  }
}

async function readBodyWithLimit(response: Response, maxBytes: number): Promise<Buffer> {
  const contentLength = Number(response.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    void response.body?.cancel();
    throw new SafeFetchError("PAYLOAD_TOO_LARGE", "Resposta excede o tamanho máximo.", 413);
  }

  if (!response.body) {
    return Buffer.alloc(0);
  }

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new SafeFetchError("PAYLOAD_TOO_LARGE", "Resposta excede o tamanho máximo.", 413);
      }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, total);
  } catch (err) {
    if (err instanceof SafeFetchError) throw err;
    void reader.cancel().catch(() => {});
    throw err;
  }
}

export async function safeFetch(
  rawUrl: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const fetchFn = options.fetchFn ?? fetch;
  const lookupFn =
    options.lookupFn ?? ((hostname: string) => dnsLookup(hostname, { all: true, verbatim: true }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let currentUrl = validateSafeUrl(rawUrl, options.isAllowedHost);

    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      await assertPublicHost(currentUrl.hostname, lookupFn);

      const response = await fetchFn(currentUrl.toString(), {
        headers: options.headers,
        redirect: "manual",
        signal: controller.signal,
      });

      if (REDIRECT_STATUSES.has(response.status)) {
        const location = response.headers.get("location");
        void response.body?.cancel();
        if (!location) {
          throw new SafeFetchError("UPSTREAM_ERROR", "Redirecionamento sem destino.", 502);
        }
        if (hop === maxRedirects) {
          throw new SafeFetchError("TOO_MANY_REDIRECTS", "Excesso de redirecionamentos.", 502);
        }
        const resolved = new URL(location, currentUrl).toString();
        currentUrl = validateSafeUrl(resolved, options.isAllowedHost);
        continue;
      }

      if (options.validateResponse) {
        try {
          options.validateResponse(response, currentUrl.toString());
        } catch (err) {
          void response.body?.cancel();
          throw err;
        }
      }

      const body = await readBodyWithLimit(response, maxBytes);
      return {
        status: response.status,
        ok: response.ok,
        headers: response.headers,
        finalUrl: currentUrl.toString(),
        body,
      };
    }

    throw new SafeFetchError("TOO_MANY_REDIRECTS", "Excesso de redirecionamentos.", 502);
  } catch (err) {
    if (err instanceof SafeFetchError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new SafeFetchError("TIMEOUT", "Tempo limite excedido ao consultar o servidor.", 504);
    }
    throw new SafeFetchError("UPSTREAM_ERROR", "Falha ao consultar recurso externo.", 502);
  } finally {
    clearTimeout(timer);
  }
}
