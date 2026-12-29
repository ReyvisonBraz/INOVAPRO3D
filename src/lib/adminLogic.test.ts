import { describe, expect, it } from "vitest";
import {
  buildCustomersCsv,
  matchesCustomerOrder,
  normalizeBrazilWhatsApp,
  parseCouponDraft,
  validateStockAdjustment,
} from "./adminLogic";

describe("normalizeBrazilWhatsApp", () => {
  it("normalizes 10 and 11 digit Brazilian local numbers with DDI 55", () => {
    expect(normalizeBrazilWhatsApp("(91) 98765-4321")).toBe("5591987654321");
    expect(normalizeBrazilWhatsApp("91 3442-1234")).toBe("559134421234");
  });

  it("preserves valid 12 and 13 digit numbers starting with 55", () => {
    expect(normalizeBrazilWhatsApp("+55 (91) 98765-4321")).toBe("5591987654321");
    expect(normalizeBrazilWhatsApp("559134421234")).toBe("559134421234");
  });

  it("rejects short, invalid, empty, or nullish inputs", () => {
    expect(normalizeBrazilWhatsApp("123")).toBe("");
    expect(normalizeBrazilWhatsApp("55123")).toBe("");
    expect(normalizeBrazilWhatsApp("12345678901234")).toBe("");
    expect(normalizeBrazilWhatsApp("")).toBe("");
    expect(normalizeBrazilWhatsApp(null)).toBe("");
    expect(normalizeBrazilWhatsApp(undefined)).toBe("");
  });
});

describe("matchesCustomerOrder", () => {
  const customer = {
    id: "cust-1",
    email: "Maria@Exemplo.com",
    phone: "(91) 99999-1111",
    whatsapp: "(91) 98888-2222",
  };

  it("matches by customerId or non-guest userId", () => {
    expect(
      matchesCustomerOrder(customer, {
        customerId: "cust-1",
        userId: "guest",
        userEmail: "",
        phone: "",
      }),
    ).toBe(true);
    expect(
      matchesCustomerOrder(customer, {
        customerId: "",
        userId: "cust-1",
        userEmail: "",
        phone: "",
      }),
    ).toBe(true);
    expect(
      matchesCustomerOrder(
        { id: "guest", email: "", phone: "", whatsapp: "" },
        { customerId: "", userId: "guest", userEmail: "", phone: "" },
      ),
    ).toBe(false);
  });

  it("matches by case-insensitive email", () => {
    expect(
      matchesCustomerOrder(customer, {
        customerId: "",
        userId: "other",
        userEmail: "  maria@exemplo.com  ",
        phone: "",
      }),
    ).toBe(true);
  });

  it("matches by normalized phone or whatsapp", () => {
    expect(
      matchesCustomerOrder(customer, {
        customerId: "",
        userId: "other",
        userEmail: "",
        phone: "5591988882222",
      }),
    ).toBe(true);
    expect(
      matchesCustomerOrder(customer, {
        customerId: "",
        userId: "other",
        userEmail: "",
        phone: "91999991111",
      }),
    ).toBe(true);
  });

  it("never leaks walk-in orders when both email and phone are empty", () => {
    const emptyCustomer = { id: "cust-empty", email: "", phone: "", whatsapp: "" };
    const walkInOrder = { customerId: "", userId: "guest", userEmail: "", phone: "" };
    expect(matchesCustomerOrder(emptyCustomer, walkInOrder)).toBe(false);
  });
});

describe("buildCustomersCsv", () => {
  it("emits UTF-8 BOM, preserves #, escapes RFC-4180 characters, and uses ISO filename", () => {
    const result = buildCustomersCsv(
      [
        {
          id: "c1",
          name: 'Ana "Pro" #1',
          email: "ana@teste.com",
          phone: "(91) 99999-0000",
          tags: ["VIP", 'Nota "A"\nEspecial'],
          createdAt: { seconds: Math.floor(new Date("2026-12-20T12:00:00Z").getTime() / 1000) },
        },
      ],
      new Date(2026, 11, 29, 10, 0, 0),
    );

    expect(result.filename).toBe("clientes_INOVAPRO_2026-12-29.csv");
    expect(result.content.startsWith("\uFEFF")).toBe(true);
    expect(result.content).toContain('"Ana ""Pro"" #1"');
    expect(result.content).toContain('"VIP; Nota ""A""\nEspecial"');
    expect(result.content).toContain("\r\n");
  });
});

describe("parseCouponDraft", () => {
  const existing = [{ code: "BEMVINDO10" }];

  it("rejects empty or duplicate codes case-insensitively", () => {
    expect(
      parseCouponDraft(
        {
          code: "   ",
          type: "percentage",
          value: "10",
          minOrderValue: "",
          maxUses: "",
          description: "",
          expiresAt: "",
        },
        existing,
      ).ok,
    ).toBe(false);

    const dup = parseCouponDraft(
      {
        code: " bemvindo10 ",
        type: "percentage",
        value: "10",
        minOrderValue: "",
        maxUses: "",
        description: "",
        expiresAt: "",
      },
      existing,
    );
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.error).toContain("BEMVINDO10");
  });

  it("rejects percentage > 100, invalid/NaN decimals, and non-integer maxUses", () => {
    expect(
      parseCouponDraft({
        code: "BIG",
        type: "percentage",
        value: "105",
        minOrderValue: "",
        maxUses: "",
        description: "",
        expiresAt: "",
      }).ok,
    ).toBe(false);
    expect(
      parseCouponDraft({
        code: "NAN",
        type: "fixed",
        value: "abc",
        minOrderValue: "",
        maxUses: "",
        description: "",
        expiresAt: "",
      }).ok,
    ).toBe(false);
    expect(
      parseCouponDraft({
        code: "NEGMIN",
        type: "fixed",
        value: "10",
        minOrderValue: "-5",
        maxUses: "",
        description: "",
        expiresAt: "",
      }).ok,
    ).toBe(false);
    expect(
      parseCouponDraft({
        code: "FLOATUSE",
        type: "fixed",
        value: "10",
        minOrderValue: "",
        maxUses: "10.5",
        description: "",
        expiresAt: "",
      }).ok,
    ).toBe(false);
  });

  it("parses comma decimals and stores YYYY-MM-DD as local end-of-day", () => {
    const parsed = parseCouponDraft(
      {
        code: "natal2026",
        type: "fixed",
        value: "15,50",
        minOrderValue: "100,00",
        maxUses: "25",
        description: "Natal",
        expiresAt: "2026-12-31",
      },
      existing,
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.code).toBe("NATAL2026");
      expect(parsed.data.value).toBe(15.5);
      expect(parsed.data.minOrderValue).toBe(100);
      expect(parsed.data.maxUses).toBe(25);
      expect(parsed.data.expiresAt?.getFullYear()).toBe(2026);
      expect(parsed.data.expiresAt?.getMonth()).toBe(11);
      expect(parsed.data.expiresAt?.getDate()).toBe(31);
      expect(parsed.data.expiresAt?.getHours()).toBe(23);
      expect(parsed.data.expiresAt?.getMinutes()).toBe(59);
      expect(parsed.data.expiresAt?.getSeconds()).toBe(59);
      expect(parsed.data.expiresAt?.getMilliseconds()).toBe(999);
    }
  });
});

describe("validateStockAdjustment", () => {
  it("rejects zero, NaN, and exits exceeding physical stock", () => {
    expect(validateStockAdjustment({ stockGrams: 500, reservedGrams: 100 }, 0, "").ok).toBe(false);
    expect(
      validateStockAdjustment({ stockGrams: 500, reservedGrams: 100 }, Number.NaN, "").ok,
    ).toBe(false);
    expect(validateStockAdjustment({ stockGrams: 200, reservedGrams: 50 }, -201, "").ok).toBe(
      false,
    );
  });

  it("warns when exit drops physical stock below reserved grams", () => {
    const res = validateStockAdjustment({ stockGrams: 500, reservedGrams: 300 }, -250, "Perda");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.nextStockGrams).toBe(250);
      expect(res.nextAvailableGrams).toBe(-50);
      expect(res.belowReserved).toBe(true);
      expect(res.warning).toBeTruthy();
      expect(res.reason).toBe("Perda");
    }
  });

  it("accepts clean entry and supplies default reason", () => {
    const res = validateStockAdjustment({ stockGrams: 500, reservedGrams: 100 }, 1000, "  ");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.nextStockGrams).toBe(1500);
      expect(res.nextAvailableGrams).toBe(1400);
      expect(res.belowReserved).toBe(false);
      expect(res.warning).toBeNull();
      expect(res.reason).toBe("Entrada de filamento");
    }
  });
});
