import { Dispatch, SetStateAction, useCallback } from "react";
import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
  writeBatch,
  type UpdateData,
  type DocumentData,
} from "firebase/firestore";
import { toast } from "sonner";
import { auth, db, handleFirestoreError, OperationType } from "../../../services/firebase";
import type { Order, Quote, Ticket, TrashEntry } from "../../../types/domain";
import type { OrderStatus } from "../../../types/domain";
import {
  InsufficientInventoryError,
  OrderOnHoldError,
  transitionOrderStatus,
} from "../../../services/inventory";
import {
  clearProductsCategory,
  productInternalRef,
  readProductInternal,
  splitProductPayload,
} from "../../../services/products";
import { normalizeBrazilWhatsApp } from "../../../lib/adminLogic";
import type { Product } from "../../../types/domain";

interface Deps {
  orders: Order[];
  products: Product[];
  fetchData: () => Promise<void>;
  selectedOrder: Order | null;
  setSelectedOrder: Dispatch<SetStateAction<Order | null>>;
  selectedCustomer: Quote | Ticket | null;
  setSelectedCustomer: Dispatch<SetStateAction<Quote | Ticket | null>>;
  setOrders: Dispatch<SetStateAction<Order[]>>;
  setQuotes: Dispatch<SetStateAction<Quote[]>>;
  setTrashItems: Dispatch<SetStateAction<TrashEntry[]>>;
}

const DELETABLE_ORDER_STATUSES = new Set<OrderStatus>(["PENDING_PAYMENT", "CANCELED"]);

function isOrderFinanciallyLocked(data: Record<string, unknown>): boolean {
  return (
    data.paymentStatus === "APPROVED" ||
    Boolean(data.paidAt) ||
    data.status === "PAID" ||
    data.fulfillmentHold === true
  );
}

function recordLabel(type: string, id: string, data: DocumentData): string {
  const candidate =
    data.fileName || data.name || data.title || data.userName || data.email || data.code;
  const collectionNames: Record<string, string> = {
    orders: "Pedido",
    quotes: "Orçamento",
    products: "Produto",
    categories: "Categoria",
    materials: "Material",
    customers: "Cliente",
    tickets: "Ticket",
    faqs: "FAQ",
    showcase: "Item da vitrine",
    coupons: "Cupom",
  };
  return candidate
    ? String(candidate)
    : `${collectionNames[type] || "Registro"} #${id.slice(0, 8)}`;
}

/**
 * Ações genéricas sobre registros do admin: atualizar status (com atalho de
 * notificação WhatsApp para pedidos), soft-delete e código de rastreio.
 */
export function useAdminActions({
  orders,
  products,
  fetchData,
  selectedOrder,
  setSelectedOrder,
  selectedCustomer,
  setSelectedCustomer,
  setOrders,
  setQuotes,
  setTrashItems,
}: Deps) {
  const updateStatus = useCallback(
    async (type: string, id: string, newStatus: string | Record<string, unknown>) => {
      try {
        const payload = typeof newStatus === "object" ? newStatus : { status: newStatus };
        if (type === "orders" && typeof newStatus === "string") {
          const order = orders.find((item) => item.id === id) ?? selectedOrder;
          if (!order) throw new Error("Pedido nao encontrado para atualizar o status.");
          await transitionOrderStatus(order, newStatus as OrderStatus);
        } else {
          await updateDoc(doc(db, type, id), payload as UpdateData<DocumentData>);
        }
        await fetchData();
        if (type === "orders" && selectedOrder?.id === id) {
          setSelectedOrder((prev) => (prev ? { ...prev, ...payload } : null));
        }
        if (type === "quotes" && selectedCustomer?.id === id) {
          setSelectedCustomer((prev) => (prev ? { ...prev, ...payload } : null));
        }

        if (type === "orders" && typeof newStatus === "string") {
          const order = orders.find((o) => o.id === id) ?? selectedOrder;
          const waPhone = normalizeBrazilWhatsApp(order?.phone ?? "");
          if (waPhone) {
            const orderId = id.slice(0, 8).toUpperCase();
            const origin = window.location.origin;
            const STATUS_MESSAGES: Partial<Record<string, string>> = {
              PAID: `✅ Pagamento confirmado! Seu pedido #${orderId} foi confirmado. Acompanhe as etapas em ${origin}/meus-pedidos`,
              QUEUE: `🖨️ Seu pedido #${orderId} entrou na fila de impressão! Acompanhe em ${origin}/meus-pedidos`,
              SLICING: `🧩 Seu pedido #${orderId} está em preparação/fatiamento para impressão. Acompanhe em ${origin}/meus-pedidos`,
              PRINTING: `⚡ Impressão iniciada! Seu pedido #${orderId} está sendo fabricado agora. Acompanhe em ${origin}/meus-pedidos`,
              FINISHING: `🔧 Acabamento em andamento! Seu pedido #${orderId} está na fase de finalização.`,
              READY: `📦 Seu pedido #${orderId} está pronto! Acompanhe em ${origin}/meus-pedidos`,
              SHIPPED: `🚚 Pedido enviado! Seu pedido #${orderId} está a caminho. Acompanhe em ${origin}/meus-pedidos`,
              COMPLETED: `✅ Pedido entregue! Obrigado por escolher a INOVAPRO3D. Seu pedido #${orderId} foi concluído com sucesso! ⭐`,
              CANCELED: `❌ Seu pedido #${orderId} foi cancelado. Em caso de dúvidas, entre em contato conosco.`,
            };
            const text =
              STATUS_MESSAGES[newStatus] ??
              `📦 Atualização do seu pedido #${orderId}: status alterado para "${newStatus}". Acompanhe em ${origin}/meus-pedidos`;
            const waUrl = `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(text)}`;
            toast.success("Status atualizado!", {
              action: {
                label: "Notificar via WhatsApp",
                onClick: () => window.open(waUrl, "_blank", "noopener,noreferrer"),
              },
            });
            return;
          }
        }

        toast.success("Registro atualizado com sucesso!");
      } catch (err) {
        if (err instanceof OrderOnHoldError) {
          toast.error("Pedido retido para revisão", { description: err.message });
          return;
        }
        if (err instanceof InsufficientInventoryError) {
          toast.error("Filamento insuficiente", { description: err.shortages.join("; ") });
          return;
        }
        handleFirestoreError(err, OperationType.UPDATE, `${type}/${id}`);
      }
    },
    [fetchData, orders, selectedOrder, setSelectedOrder, selectedCustomer, setSelectedCustomer],
  );

  const cancelOrders = useCallback(
    async (selected: Order[]) => {
      const targets = selected.filter((order) => order.status !== "CANCELED");
      if (!targets.length) {
        toast.info("Os pedidos selecionados já estão cancelados.");
        return { canceled: 0, blocked: 0 };
      }
      let canceled = 0;
      let blocked = 0;
      for (const order of targets) {
        try {
          await transitionOrderStatus(order, "CANCELED");
          canceled += 1;
        } catch {
          blocked += 1;
        }
      }
      if (canceled > 0) {
        await fetchData();
        toast.success(`${canceled} ${canceled === 1 ? "pedido cancelado" : "pedidos cancelados"}.`);
      }
      if (blocked > 0) {
        toast.warning(
          `${blocked} ${blocked === 1 ? "pedido não pôde" : "pedidos não puderam"} ser cancelado(s).`,
        );
      }
      return { canceled, blocked };
    },
    [fetchData],
  );

  const moveToTrash = useCallback(
    async (type: string, id: string, notify = true, refresh = true): Promise<boolean> => {
      try {
        const sourceRef = doc(db, type, id);
        const sourceSnap = await getDoc(sourceRef);
        if (!sourceSnap.exists()) throw new Error("Registro não encontrado.");
        const sourceData = sourceSnap.data();

        if (type === "orders") {
          const status = sourceData.status as OrderStatus;
          if (!DELETABLE_ORDER_STATUSES.has(status) || isOrderFinanciallyLocked(sourceData)) {
            if (notify) {
              toast.error("Este pedido não pode ser excluído", {
                description: isOrderFinanciallyLocked(sourceData)
                  ? "Pedidos pagos ou em revisão financeira (estorno/chargeback) não podem ser movidos para a lixeira."
                  : "Mova-o para Aguardando pagamento ou cancele-o primeiro. Etapas produtivas não retrocedem automaticamente para preservar o estoque.",
              });
            }
            return false;
          }
        }

        if (type === "quotes") {
          const convertedOrderId = sourceData.convertedOrderId as string | undefined;
          let linkedOrder = convertedOrderId
            ? orders.find((order) => order.id === convertedOrderId)
            : undefined;
          if (convertedOrderId && !linkedOrder) {
            const linkedSnapshot = await getDoc(doc(db, "orders", convertedOrderId));
            if (linkedSnapshot.exists()) {
              linkedOrder = { id: linkedSnapshot.id, ...linkedSnapshot.data() } as Order;
            }
          }
          if (linkedOrder && !DELETABLE_ORDER_STATUSES.has(linkedOrder.status)) {
            if (notify) {
              toast.error("Orçamento vinculado a um pedido em andamento", {
                description:
                  "Volte ou cancele o pedido vinculado antes de mover este orçamento para a lixeira.",
              });
            }
            return false;
          }
        }

        // O produto vive em dois documentos. A lixeira guarda a cópia inteira,
        // senão restaurar traria um produto sem a procedência nem o insumo de
        // fabricação — campos que ninguém notaria terem sumido.
        let archivedData = sourceData;
        if (type === "products") {
          const internal = await readProductInternal(id);
          if (internal) archivedData = { ...sourceData, ...internal };
        }

        const trashRef = doc(collection(db, "trash"));
        const batch = writeBatch(db);
        batch.set(trashRef, {
          sourceCollection: type,
          originalId: id,
          label: recordLabel(type, id, sourceData),
          data: archivedData,
          deletedAt: serverTimestamp(),
          deletedBy: auth.currentUser?.email || auth.currentUser?.uid || null,
        });
        if (type === "orders" || type === "quotes") {
          batch.update(sourceRef, {
            status: type === "orders" ? "CANCELED" : "DISCARDED",
            _deleted: true,
            deletedAt: serverTimestamp(),
          });
        } else {
          batch.delete(sourceRef);
          if (type === "products") batch.delete(productInternalRef(id));
        }
        await batch.commit();
        if (type === "orders") setOrders((prev) => prev.filter((o) => o.id !== id));
        else if (type === "quotes") setQuotes((prev) => prev.filter((q) => q.id !== id));
        if (type === "categories") {
          const linkedProductIds = products.filter((p) => p.categoryId === id).map((p) => p.id);
          if (linkedProductIds.length) await clearProductsCategory(linkedProductIds);
        }
        if (refresh) await fetchData();
        if (notify) toast.success("Item movido para a lixeira.");
        return true;
      } catch (err) {
        const e = err as { code?: string; message?: string };
        const msg =
          e.code === "permission-denied"
            ? "Sem permissão para excluir. Verifique as regras do Firestore."
            : e.message || "Erro ao excluir item.";
        if (notify) toast.error(msg);
        return false;
      }
    },
    [fetchData, orders, products, setOrders, setQuotes],
  );

  const deleteItem = useCallback(
    (type: string, id: string) => moveToTrash(type, id),
    [moveToTrash],
  );

  const deleteItems = useCallback(
    async (type: string, ids: string[]) => {
      let moved = 0;
      for (const id of ids) if (await moveToTrash(type, id, false, false)) moved += 1;
      if (moved) await fetchData();
      const blocked = ids.length - moved;
      if (moved)
        toast.success(`${moved} ${moved === 1 ? "item movido" : "itens movidos"} para a lixeira.`);
      if (blocked) {
        toast.warning(
          `${blocked} ${blocked === 1 ? "item não pôde" : "itens não puderam"} ser excluído(s).`,
          {
            description: "Pedidos em andamento e orçamentos vinculados foram preservados.",
          },
        );
      }
      return { moved, blocked };
    },
    [fetchData, moveToTrash],
  );

  const restoreTrashItem = useCallback(
    async (entry: TrashEntry) => {
      try {
        const batch = writeBatch(db);
        if (entry.sourceCollection === "products") {
          // A lixeira guarda o produto inteiro; ao voltar, ele se divide de
          // novo nas duas metades — pela mesma função que a gravação usa.
          const { publicData, internalData } = splitProductPayload(entry.data);
          batch.set(doc(db, "products", entry.originalId), publicData);
          if (Object.keys(internalData).length > 0) {
            batch.set(productInternalRef(entry.originalId), internalData);
          }
        } else {
          batch.set(doc(db, entry.sourceCollection, entry.originalId), entry.data);
        }
        batch.delete(doc(db, "trash", entry.id));
        await batch.commit();
        setTrashItems((current) => current.filter((item) => item.id !== entry.id));
        await fetchData();
        toast.success("Item restaurado com sucesso.");
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `trash/${entry.id}`);
      }
    },
    [fetchData, setTrashItems],
  );

  const permanentlyDeleteTrashItem = useCallback(
    async (entry: TrashEntry) => {
      try {
        const batch = writeBatch(db);
        if (entry.sourceCollection === "orders" || entry.sourceCollection === "quotes") {
          batch.delete(doc(db, entry.sourceCollection, entry.originalId));
        }
        batch.delete(doc(db, "trash", entry.id));
        await batch.commit();
        setTrashItems((current) => current.filter((item) => item.id !== entry.id));
        toast.success("Item excluído permanentemente.");
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `trash/${entry.id}`);
      }
    },
    [setTrashItems],
  );

  const emptyTrashItems = useCallback(
    async (entries: TrashEntry[]) => {
      if (!entries.length) return;
      try {
        for (let offset = 0; offset < entries.length; offset += 400) {
          const batch = writeBatch(db);
          const chunk = entries.slice(offset, offset + 400);
          for (const entry of chunk) {
            if (entry.sourceCollection === "orders" || entry.sourceCollection === "quotes") {
              batch.delete(doc(db, entry.sourceCollection, entry.originalId));
            }
            batch.delete(doc(db, "trash", entry.id));
          }
          await batch.commit();
        }
        const deletedIds = new Set(entries.map((entry) => entry.id));
        setTrashItems((current) => current.filter((item) => !deletedIds.has(item.id)));
        toast.success(
          `${entries.length} ${entries.length === 1 ? "item excluído" : "itens excluídos"} definitivamente.`,
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, "trash");
      }
    },
    [setTrashItems],
  );

  const handleUpdateTracking = useCallback(
    async (id: string, trackingCode: string) => {
      const normalized = trackingCode.trim().toUpperCase();
      const current =
        selectedOrder?.id === id ? selectedOrder : orders.find((order) => order.id === id);
      if ((current?.trackingCode ?? "").trim().toUpperCase() === normalized) {
        return;
      }
      try {
        await updateDoc(doc(db, "orders", id), {
          trackingCode: normalized ? normalized : deleteField(),
          updatedAt: serverTimestamp(),
        });
        setOrders((prev) =>
          prev.map((order) =>
            order.id === id ? { ...order, trackingCode: normalized || undefined } : order,
          ),
        );
        setSelectedOrder((prev) =>
          prev && prev.id === id ? { ...prev, trackingCode: normalized || undefined } : prev,
        );
        toast.success(
          normalized ? "Código de rastreio atualizado!" : "Código de rastreio removido.",
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, "orders");
      }
    },
    [orders, selectedOrder, setOrders, setSelectedOrder],
  );

  const recordOrderPayment = useCallback(
    async (
      order: Order,
      input: {
        mode: "FULL" | "PARTIAL" | "RESET";
        amount?: number;
        paymentTerms?: string;
      },
    ): Promise<boolean> => {
      if (order.fulfillmentHold) {
        toast.error("Pedido retido para revisão", {
          description: "Resolva o estorno/chargeback antes de alterar o recebimento manualmente.",
        });
        return false;
      }

      const total = Math.max(0, Number((Number(order.total) || 0).toFixed(2)));
      const normalizedTerms =
        input.paymentTerms !== undefined ? input.paymentTerms.trim() : undefined;
      let patch: Record<string, unknown> = {};
      let localPatch: Partial<Order> = {};
      let logDetails = "";

      if (input.mode === "FULL") {
        patch = {
          paymentStatus: "APPROVED",
          paidAmount: total,
          paidAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          ...(normalizedTerms !== undefined
            ? { paymentTerms: normalizedTerms || deleteField() }
            : {}),
        };
        localPatch = {
          paymentStatus: "APPROVED",
          paidAmount: total,
          paidAt: { seconds: Math.floor(Date.now() / 1000) },
          ...(normalizedTerms !== undefined ? { paymentTerms: normalizedTerms || undefined } : {}),
        };
        logDetails = `Pagamento integral confirmado no pedido #${order.id.slice(0, 8).toUpperCase()} (R$ ${total.toFixed(2)})`;
      } else if (input.mode === "PARTIAL") {
        const amount = Number((Number(input.amount) || 0).toFixed(2));
        if (!Number.isFinite(amount) || amount <= 0 || amount >= total) {
          toast.error("Informe um valor parcial maior que zero e menor que o total do pedido.");
          return false;
        }
        patch = {
          paymentStatus: "PENDING",
          paidAmount: amount,
          paidAt: deleteField(),
          updatedAt: serverTimestamp(),
          ...(normalizedTerms !== undefined
            ? { paymentTerms: normalizedTerms || deleteField() }
            : {}),
        };
        localPatch = {
          paymentStatus: "PENDING",
          paidAmount: amount,
          paidAt: undefined,
          ...(normalizedTerms !== undefined ? { paymentTerms: normalizedTerms || undefined } : {}),
        };
        logDetails = `Entrada parcial registrada no pedido #${order.id.slice(0, 8).toUpperCase()} (R$ ${amount.toFixed(2)} de R$ ${total.toFixed(2)})`;
      } else {
        if (
          order.paymentProvider === "mercadopago" &&
          order.paymentStatus === "APPROVED" &&
          order.paymentId
        ) {
          toast.error("Pagamento confirmado pelo Mercado Pago", {
            description: "Não é permitido reverter manualmente um recebimento conciliado via MP.",
          });
          return false;
        }
        patch = {
          paymentStatus: "NOT_STARTED",
          paidAmount: 0,
          paidAt: deleteField(),
          updatedAt: serverTimestamp(),
          ...(normalizedTerms !== undefined
            ? { paymentTerms: normalizedTerms || deleteField() }
            : {}),
        };
        localPatch = {
          paymentStatus: "NOT_STARTED",
          paidAmount: 0,
          paidAt: undefined,
          ...(normalizedTerms !== undefined ? { paymentTerms: normalizedTerms || undefined } : {}),
        };
        logDetails = `Recebimento do pedido #${order.id.slice(0, 8).toUpperCase()} redefinido para A receber`;
      }

      try {
        await updateDoc(doc(db, "orders", order.id), patch as UpdateData<DocumentData>);
        await addDoc(collection(db, "logs"), {
          action: "RECORD_ORDER_PAYMENT",
          orderId: order.id,
          mode: input.mode,
          paidAmount: localPatch.paidAmount ?? 0,
          details: logDetails,
          adminId: auth.currentUser?.uid || null,
          adminEmail: auth.currentUser?.email || null,
          createdAt: serverTimestamp(),
        });
        if (selectedOrder?.id === order.id) {
          setSelectedOrder((prev) => (prev ? { ...prev, ...localPatch } : null));
        }
        await fetchData();
        toast.success(
          input.mode === "FULL"
            ? "Pagamento total confirmado!"
            : input.mode === "PARTIAL"
              ? "Entrada parcial registrada!"
              : "Situação financeira definida como A receber.",
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
        return false;
      }
    },
    [fetchData, selectedOrder, setSelectedOrder],
  );

  return {
    updateStatus,
    recordOrderPayment,
    cancelOrders,
    deleteItem,
    deleteItems,
    restoreTrashItem,
    permanentlyDeleteTrashItem,
    emptyTrashItems,
    handleUpdateTracking,
  };
}
