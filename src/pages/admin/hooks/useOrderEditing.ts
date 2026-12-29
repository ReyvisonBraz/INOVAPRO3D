import { useCallback, useState } from "react";
import { toast } from "sonner";
import { updateOrderItems } from "../../../services/orders";
import { handleFirestoreError, OperationType } from "../../../services/firebase";
import type { Order, OrderItem } from "../../../types/domain";

interface UseOrderEditingOptions {
  onItemsUpdated?: (orderId: string, items: OrderItem[], total: number) => void;
}

export function useOrderEditing(options?: UseOrderEditingOptions) {
  const onItemsUpdated = options?.onItemsUpdated;
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [editingItems, setEditingItems] = useState(false);
  const [editedItems, setEditedItems] = useState<OrderItem[]>([]);
  const [isSavingItems, setIsSavingItems] = useState(false);

  const selectOrder = useCallback((order: Order | null) => {
    setSelectedOrder(order);
    setEditingItems(false);
    setEditedItems([]);
  }, []);

  const handleToggleItemEditing = useCallback(async () => {
    if (!selectedOrder || isSavingItems) return;

    if (!editingItems) {
      setEditedItems(JSON.parse(JSON.stringify(selectedOrder.items || [])) as OrderItem[]);
      setEditingItems(true);
      return;
    }

    const sanitizedItems = editedItems.map((item) => ({
      ...item,
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
      price: Math.max(0, Number(item.price) || 0),
    }));
    const newTotal = Number(
      sanitizedItems
        .reduce((total, item) => total + (item.price || 0) * (item.quantity || 1), 0)
        .toFixed(2),
    );

    setIsSavingItems(true);
    try {
      await updateOrderItems(selectedOrder.id, sanitizedItems, newTotal);
      setSelectedOrder((order) =>
        order && order.id === selectedOrder.id
          ? { ...order, items: sanitizedItems, total: newTotal }
          : order,
      );
      onItemsUpdated?.(selectedOrder.id, sanitizedItems, newTotal);
      setEditingItems(false);
      toast.success("Itens atualizados!");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${selectedOrder.id}`);
    } finally {
      setIsSavingItems(false);
    }
  }, [editedItems, editingItems, isSavingItems, onItemsUpdated, selectedOrder]);

  const updateEditedItem = useCallback((index: number, patch: Partial<OrderItem>) => {
    setEditedItems((items) => {
      const next = [...items];
      next[index] = { ...next[index], ...patch };
      return next;
    });
  }, []);

  return {
    selectedOrder,
    setSelectedOrder,
    selectOrder,
    editingItems,
    editedItems,
    isSavingItems,
    handleToggleItemEditing,
    updateEditedItem,
  };
}
