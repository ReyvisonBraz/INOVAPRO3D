import { describe, expect, it, vi } from "vitest";
import { isPrivateOrReservedIp, safeFetch, SafeFetchError } from "./_safeFetch";

const publicLookup = async () => [{ address: "93.184.216.34", family: 4 }];

describe("isPrivateOrReservedIp", () => {
  it("bloqueia endereços IPv4 privados, loopback, link-local, metadata e reservados", () => {
    for (const ip of [
      "0.0.0.0",
      "10.0.0.1",
      "100.64.0.1",
      "127.0.0.1",
      "169.254.169.254",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.10",
      "224.0.0.1",
      "255.255.255.255",
    ]) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(true);
    }
  });

  it("bloqueia endereços IPv6 loopback, ULA, link-local e IPv4 mapeado privado", () => {
    for (const ip of [
      "::",
      "::1",
      "fc00::1",
      "fd12:3456::1",
      "fe80::1",
      "::ffff:127.0.0.1",
      "::ffff:169.254.169.254",
      "::ffff:7f00:1",
      "64:ff9b::10.0.0.1",
    ]) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(true);
    }
  });

  it("permite endereços públicos IPv4 e IPv6", () => {
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrReservedIp("2606:2800:220:1:248:1893:25c8:1946")).toBe(false);
  });
});

describe("safeFetch", () => {
  it("rejeita protocolo http e URLs com credenciais", async () => {
    const fetchFn = vi.fn();
    await expect(
      safeFetch("http://example.com/a", { fetchFn, lookupFn: publicLookup }),
    ).rejects.toMatchObject({ code: "PROTOCOL_NOT_ALLOWED", status: 400 });

    await expect(
      safeFetch("https://user:pass@example.com/a", { fetchFn, lookupFn: publicLookup }),
    ).rejects.toMatchObject({ code: "INVALID_URL", status: 400 });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("rejeita host que resolve para IP privado ou metadata", async () => {
    const fetchFn = vi.fn();
    await expect(
      safeFetch("https://internal.example.com/", {
        fetchFn,
        lookupFn: async () => [{ address: "169.254.169.254", family: 4 }],
      }),
    ).rejects.toMatchObject({ code: "PRIVATE_ADDRESS", status: 403 });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("revalida allowlist e IP em cada redirect e bloqueia redirecionamento para fora", async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: "https://evil.example.net/secret" },
      }),
    );

    await expect(
      safeFetch("https://makerworld.com/img.jpg", {
        isAllowedHost: (host) => host === "makerworld.com",
        fetchFn,
        lookupFn: publicLookup,
      }),
    ).rejects.toMatchObject({ code: "HOST_NOT_ALLOWED", status: 403 });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("impõe teto de bytes em streaming mesmo sem Content-Length", async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(600));
        controller.enqueue(new Uint8Array(600));
        controller.close();
      },
    });
    const fetchFn = vi.fn().mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { "content-type": "image/png" },
      }),
    );

    await expect(
      safeFetch("https://cdn.example.com/big.png", {
        maxBytes: 1000,
        fetchFn,
        lookupFn: publicLookup,
      }),
    ).rejects.toMatchObject({ code: "PAYLOAD_TOO_LARGE", status: 413 });
  });

  it("segue redirect válido e retorna corpo dentro do limite", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 301,
          headers: { location: "https://cdn.example.com/ok.png" },
        }),
      )
      .mockResolvedValueOnce(
        new Response("png-data", { status: 200, headers: { "content-type": "image/png" } }),
      );

    const result = await safeFetch("https://example.com/start.png", {
      isAllowedHost: (h) => h.endsWith("example.com"),
      fetchFn,
      lookupFn: publicLookup,
      validateResponse(res) {
        if (!res.ok) throw new SafeFetchError("UPSTREAM_ERROR", "fail", 502);
      },
    });
    expect(result.finalUrl).toBe("https://cdn.example.com/ok.png");
    expect(result.body.toString("utf8")).toBe("png-data");
  });

  it("aborta por excesso de redirects", async () => {
    const fetchFn = vi
      .fn()
      .mockImplementation(
        async () =>
          new Response(null, { status: 302, headers: { location: "https://example.com/loop" } }),
      );
    await expect(
      safeFetch("https://example.com/loop", {
        maxRedirects: 2,
        fetchFn,
        lookupFn: publicLookup,
      }),
    ).rejects.toMatchObject({ code: "TOO_MANY_REDIRECTS", status: 502 });
  });
});
