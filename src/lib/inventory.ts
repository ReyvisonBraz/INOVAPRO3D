import type { MaterialUsage, OrderStatus } from "../types/domain";

export type InventoryAction = "NONE" | "RESERVE" | "CONSUME" | "RELEASE";

export function inventoryActionForTransition(from: OrderStatus, to: OrderStatus): InventoryAction {
  if (to === "CANCELED") return "RELEASE";
  if (to === "PRINTING" && from !== "PRINTING") return "CONSUME";
  if (to === "QUEUE" && from !== "QUEUE") return "RESERVE";
  return "NONE";
}

export function aggregateMaterialUsages(usages: MaterialUsage[] = []): Map<string, number> {
  const totals = new Map<string, number>();
  for (const usage of usages) {
    const grams = Number(usage.estimatedGrams);
    if (
      usage.inventoryTracked === false ||
      !usage.materialId ||
      !Number.isFinite(grams) ||
      grams <= 0
    )
      continue;
    totals.set(usage.materialId, (totals.get(usage.materialId) ?? 0) + grams);
  }
  return totals;
}

export function availableStock(stockGrams?: number, reservedGrams?: number): number {
  return Math.max(0, Number(stockGrams ?? 0) - Number(reservedGrams ?? 0));
}

export interface MaterialTransitionDelta {
  materialId: string;
  estimatedGrams: number;
  alreadyReservedGrams: number;
  alreadyConsumedGrams: number;
  reserveDelta: number;
  consumeDelta: number;
  releaseDelta: number;
  neededFromAvailable: number;
}

/**
 * Planeja o movimento real de cada filamento evitando dupla reserva ou duplo
 * consumo quando o pedido retorna a QUEUE/PRINTING (ex.: PRINTING → QUEUE → PRINTING).
 */
export function planInventoryTransition(
  from: OrderStatus,
  to: OrderStatus,
  usages: MaterialUsage[] = [],
): { action: InventoryAction; deltas: MaterialTransitionDelta[] } {
  const action = inventoryActionForTransition(from, to);
  if (action === "NONE") return { action, deltas: [] };

  const grouped = new Map<string, { estimated: number; reserved: number; consumed: number }>();
  for (const usage of usages) {
    if (usage.inventoryTracked === false || !usage.materialId) continue;
    const est = Number(usage.estimatedGrams);
    if (!Number.isFinite(est) || est <= 0) continue;
    const res = Math.max(0, Number(usage.reservedGrams ?? 0) || 0);
    const con = Math.max(0, Number(usage.consumedGrams ?? 0) || 0);
    const prev = grouped.get(usage.materialId) ?? { estimated: 0, reserved: 0, consumed: 0 };
    grouped.set(usage.materialId, {
      estimated: prev.estimated + est,
      reserved: prev.reserved + res,
      consumed: prev.consumed + con,
    });
  }

  const deltas: MaterialTransitionDelta[] = [];
  for (const [materialId, totals] of grouped) {
    const remainingToConsume = Math.max(0, totals.estimated - totals.consumed);
    let reserveDelta = 0;
    let consumeDelta = 0;
    let releaseDelta = 0;
    let neededFromAvailable = 0;

    if (action === "RESERVE") {
      reserveDelta = Math.max(0, remainingToConsume - totals.reserved);
      neededFromAvailable = reserveDelta;
    } else if (action === "CONSUME") {
      consumeDelta = remainingToConsume;
      releaseDelta = Math.min(totals.reserved, remainingToConsume);
      neededFromAvailable = Math.max(0, remainingToConsume - totals.reserved);
    } else if (action === "RELEASE") {
      // Nunca devolve ao rolo plástico já consumido/extrudado.
      releaseDelta = totals.reserved;
    }

    deltas.push({
      materialId,
      estimatedGrams: totals.estimated,
      alreadyReservedGrams: totals.reserved,
      alreadyConsumedGrams: totals.consumed,
      reserveDelta,
      consumeDelta,
      releaseDelta,
      neededFromAvailable,
    });
  }

  return { action, deltas };
}
