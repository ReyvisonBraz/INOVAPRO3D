import {
  addDoc,
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { planInventoryTransition } from "../lib/inventory";
import type { InventoryMovementType, MaterialUsage, Order, OrderStatus } from "../types/domain";

export interface MaterialDraft {
  name: string;
  type: string;
  color: string;
  pricePerKg: number;
  stockGrams: number;
  reservedGrams: number;
  minimumStockGrams: number;
  brand: string;
  supplier: string;
  batch: string;
  location: string;
  notes: string;
  inStock: boolean;
  active: boolean;
}

export async function createMaterial(draft: MaterialDraft): Promise<void> {
  await addDoc(collection(db, "materials"), {
    ...draft,
    inStock: draft.stockGrams > 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Campos que a edição de um filamento pode alterar.
 *
 * Saldo, reserva e `inStock` ficam de fora DE PROPÓSITO: quem mexe neles é
 * `adjustMaterialStock`, que grava a movimentação em `inventoryMovements`.
 * Deixar o formulário reescrever o saldo furaria esse livro-razão.
 */
export type MaterialEditableFields = Omit<
  MaterialDraft,
  "stockGrams" | "reservedGrams" | "inStock"
>;

export async function updateMaterial(
  materialId: string,
  patch: MaterialEditableFields,
): Promise<void> {
  await updateDoc(doc(db, "materials", materialId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export class InsufficientInventoryError extends Error {
  constructor(public readonly shortages: string[]) {
    super(`Estoque insuficiente: ${shortages.join(", ")}`);
    this.name = "InsufficientInventoryError";
  }
}

export class OrderOnHoldError extends Error {
  constructor(public readonly reason?: string) {
    super(
      reason
        ? `Pedido retido para revisão (${reason}). Regularize antes de avançar a produção.`
        : "Pedido retido para revisão de pagamento. Regularize antes de avançar a produção.",
    );
    this.name = "OrderOnHoldError";
  }
}

/**
 * Altera a etapa do pedido e movimenta todos os filamentos na mesma transacao.
 * Relê o pedido dentro da transação para evitar corrida entre operadores e usa
 * `planInventoryTransition` para impedir dupla reserva ou duplo consumo.
 */
export async function transitionOrderStatus(order: Order, nextStatus: OrderStatus): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const orderRef = doc(db, "orders", order.id);
    const liveOrderSnap = await transaction.get(orderRef);
    if (!liveOrderSnap.exists()) {
      throw new Error("Pedido não encontrado.");
    }
    const liveOrder = { id: liveOrderSnap.id, ...liveOrderSnap.data() } as Order;

    if (liveOrder.fulfillmentHold === true && nextStatus !== "CANCELED") {
      throw new OrderOnHoldError(liveOrder.fulfillmentHoldReason);
    }

    const fromStatus = liveOrder.status;
    const rawUsages = liveOrder.materialUsages?.length
      ? liveOrder.materialUsages
      : (liveOrder.items ?? []).flatMap((item) => item.materialUsages ?? []);
    const { action, deltas } = planInventoryTransition(fromStatus, nextStatus, rawUsages);

    const materialEntries = await Promise.all(
      deltas.map(async (delta) => {
        const ref = doc(db, "materials", delta.materialId);
        const snapshot = await transaction.get(ref);
        return { delta, ref, snapshot };
      }),
    );

    const shortages: string[] = [];
    if (action === "RESERVE" || action === "CONSUME") {
      for (const { delta, snapshot } of materialEntries) {
        if (delta.neededFromAvailable <= 0) continue;
        if (!snapshot.exists()) {
          shortages.push(`${delta.materialId} nao cadastrado`);
          continue;
        }
        const data = snapshot.data();
        const stock = Number(data.stockGrams ?? 0);
        const reserved = Number(data.reservedGrams ?? 0);
        const available = stock - reserved;
        if (available < delta.neededFromAvailable) {
          shortages.push(
            `${data.name ?? delta.materialId}: faltam ${Math.ceil(delta.neededFromAvailable - available)}g`,
          );
        }
      }
    }
    if (shortages.length) throw new InsufficientInventoryError(shortages);

    for (const { delta, ref, snapshot } of materialEntries) {
      if (!snapshot.exists() || action === "NONE") continue;
      const data = snapshot.data();
      const stock = Number(data.stockGrams ?? 0);
      const reserved = Number(data.reservedGrams ?? 0);
      let stockAfter = stock;
      let reservedAfter = reserved;
      let quantity = 0;
      let movementType: InventoryMovementType | null = null;

      if (action === "RESERVE" && delta.reserveDelta > 0) {
        reservedAfter += delta.reserveDelta;
        quantity = delta.reserveDelta;
        movementType = "RESERVATION";
      } else if (action === "CONSUME" && delta.consumeDelta > 0) {
        stockAfter = Math.max(0, stock - delta.consumeDelta);
        reservedAfter = Math.max(0, reserved - delta.releaseDelta);
        quantity = delta.consumeDelta;
        movementType = "CONSUMPTION";
      } else if (action === "RELEASE" && delta.releaseDelta > 0) {
        reservedAfter = Math.max(0, reserved - delta.releaseDelta);
        quantity = delta.releaseDelta;
        movementType = "RELEASE";
      }

      if (!movementType || quantity <= 0) continue;

      transaction.update(ref, {
        stockGrams: stockAfter,
        reservedGrams: reservedAfter,
        inStock: stockAfter - reservedAfter > 0,
        updatedAt: serverTimestamp(),
      });
      const movementRef = doc(collection(db, "inventoryMovements"));
      transaction.set(movementRef, {
        materialId: delta.materialId,
        materialName: data.name ?? delta.materialId,
        type: movementType,
        quantityGrams: quantity,
        orderId: order.id,
        reason: `Mudanca de ${fromStatus} para ${nextStatus}`,
        adminId: auth.currentUser?.uid ?? null,
        stockAfterGrams: stockAfter,
        reservedAfterGrams: reservedAfter,
        createdAt: serverTimestamp(),
      });
    }

    const updatedUsages: MaterialUsage[] = rawUsages.map((usage) => {
      if (usage.inventoryTracked === false) return usage;
      const estimated = Math.max(0, Number(usage.estimatedGrams) || 0);
      const consumed = Math.max(0, Number(usage.consumedGrams ?? 0) || 0);
      if (action === "RESERVE") {
        return {
          ...usage,
          reservedGrams: Math.max(0, estimated - consumed),
        };
      }
      if (action === "CONSUME") {
        return { ...usage, reservedGrams: 0, consumedGrams: estimated };
      }
      if (action === "RELEASE") {
        return { ...usage, reservedGrams: 0 };
      }
      return usage;
    });

    transaction.update(orderRef, {
      status: nextStatus,
      ...(deltas.length ? { materialUsages: updatedUsages } : {}),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function adjustMaterialStock(
  materialId: string,
  deltaGrams: number,
  reason: string,
): Promise<void> {
  if (!Number.isFinite(deltaGrams) || deltaGrams === 0)
    throw new Error("Informe uma quantidade diferente de zero.");
  await runTransaction(db, async (transaction) => {
    const materialRef = doc(db, "materials", materialId);
    const snapshot = await transaction.get(materialRef);
    if (!snapshot.exists()) throw new Error("Filamento nao encontrado.");
    const data = snapshot.data();
    const stock = Number(data.stockGrams ?? 0);
    const reserved = Number(data.reservedGrams ?? 0);
    const stockAfter = stock + deltaGrams;
    if (stockAfter < reserved || stockAfter < 0)
      throw new Error("O ajuste deixaria o estoque abaixo do saldo reservado.");
    transaction.update(materialRef, {
      stockGrams: stockAfter,
      inStock: stockAfter - reserved > 0,
      updatedAt: serverTimestamp(),
    });
    transaction.set(doc(collection(db, "inventoryMovements")), {
      materialId,
      materialName: data.name ?? materialId,
      type: deltaGrams > 0 ? "ENTRY" : "ADJUSTMENT",
      quantityGrams: Math.abs(deltaGrams),
      reason,
      adminId: auth.currentUser?.uid ?? null,
      stockAfterGrams: stockAfter,
      reservedAfterGrams: reserved,
      createdAt: serverTimestamp(),
    });
  });
}
