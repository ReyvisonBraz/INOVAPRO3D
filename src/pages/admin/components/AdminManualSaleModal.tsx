import { useMemo, useState, type FormEvent } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { auth, db } from "../../../services/firebase";
import { Button } from "../../../components/ui/Button";
import { NumberField } from "../../../components/ui/NumberField";
import { buildQuotePayload } from "../../../lib/quotes";
import { InsufficientInventoryError, transitionOrderStatus } from "../../../services/inventory";
import type {
  Customer,
  Material,
  MaterialUsage,
  Order,
  OrderItem,
  Product,
} from "../../../types/domain";
import { AdminModal } from "./AdminModal";

interface Props {
  initialMode: "order" | "quote";
  customers: Customer[];
  products: Product[];
  materials: Material[];
  onClose: () => void;
  onSaved: () => void;
}

const fieldClass = "admin-input min-h-11 w-full";

export function AdminManualSaleModal({
  initialMode,
  customers,
  products,
  materials,
  onClose,
  onSaved,
}: Props) {
  const [mode, setMode] = useState(initialMode);
  const [customerId, setCustomerId] = useState("");
  const [catalogSelectValue, setCatalogSelectValue] = useState("");
  const [items, setItems] = useState<OrderItem[]>([]);
  const [name, setName] = useState("");
  const [imageDraft, setImageDraft] = useState("");
  const [price, setPrice] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [materialId, setMaterialId] = useState("");
  const [grams, setGrams] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [shippingRate, setShippingRate] = useState(0);
  const [customerNotes, setCustomerNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [initialPaymentMode, setInitialPaymentMode] = useState<"PENDING" | "PAID">("PENDING");
  const [releaseToQueue, setReleaseToQueue] = useState(false);
  const [saving, setSaving] = useState(false);

  const customer = customers.find((entry) => entry.id === customerId);
  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items],
  );
  const total = Math.max(0, subtotal - discount + shippingRate);
  const usages = items.flatMap((item) => item.materialUsages ?? []);

  const addItem = () => {
    if (!name.trim() || price < 0 || quantity < 1)
      return toast.error("Preencha nome, quantidade e valor do item.");
    const id = crypto.randomUUID();
    const selectedMaterial = materials.find((entry) => entry.id === materialId);
    const materialUsages: MaterialUsage[] =
      materialId && grams > 0
        ? [
            {
              materialId,
              materialName: selectedMaterial?.name,
              itemId: id,
              estimatedGrams: grams,
              reservedGrams: 0,
              consumedGrams: 0,
            },
          ]
        : [];
    setItems((current) => [
      ...current,
      {
        id,
        name: name.trim(),
        price,
        quantity,
        image: imageDraft || undefined,
        type: "PRODUCT",
        materialId: materialId || undefined,
        materialUsages,
      },
    ]);
    setName("");
    setImageDraft("");
    setPrice(0);
    setQuantity(1);
    setMaterialId("");
    setGrams(0);
  };

  const addCatalogProduct = (productId: string) => {
    const product = products.find((entry) => entry.id === productId);
    setCatalogSelectValue("");
    if (!product) return;
    setName(product.name);
    setPrice(product.basePrice);
    setImageDraft(product.images?.[0] || "");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!customer || !items.length)
      return toast.error("Selecione o cliente e adicione pelo menos um item.");
    setSaving(true);
    try {
      const common = {
        customerId: customer.id,
        userId: customer.id,
        userName: customer.name ?? "Cliente",
        userEmail: customer.email ?? "",
        phone: customer.whatsapp || customer.phone || "",
        items,
        materialUsages: usages,
        subtotal,
        discount,
        shippingRate,
        total,
        customerNotes,
        internalNotes,
        source: "manual",
        createdBy: auth.currentUser?.uid ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (mode === "order") {
        const isPaid = initialPaymentMode === "PAID";
        const orderData = {
          ...common,
          status: "PENDING_PAYMENT" as const,
          paymentMethod: "manual",
          paymentProvider: "manual",
          paymentStatus: isPaid ? ("APPROVED" as const) : ("NOT_STARTED" as const),
          paidAmount: isPaid ? total : 0,
          ...(isPaid ? { paidAt: serverTimestamp() } : {}),
        };
        const ref = await addDoc(collection(db, "orders"), orderData);
        if (releaseToQueue) {
          try {
            await transitionOrderStatus(
              {
                ...orderData,
                id: ref.id,
                createdAt: undefined,
                updatedAt: undefined,
                paidAt: undefined,
              } as Order,
              "QUEUE",
            );
            toast.success(
              isPaid
                ? "Pedido manual criado, pago e liberado para a fila!"
                : "Pedido manual criado na fila com pagamento A receber.",
            );
          } catch (err) {
            if (err instanceof InsufficientInventoryError) {
              toast.warning(
                "Pedido criado em Aguard. liberação (filamento insuficiente para entrar na fila).",
                { description: err.shortages.join("; ") },
              );
            } else {
              toast.warning("Pedido criado, mas não foi possível liberar para a fila agora.");
            }
          }
        } else {
          toast.success(
            isPaid
              ? "Pedido manual criado como Pago (aguardando liberação)."
              : "Pedido manual criado (A receber / Aguard. liberação).",
          );
        }
      } else {
        const first = items[0];
        const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
        const totalGrams = usages.reduce((sum, usage) => sum + (usage.estimatedGrams || 0), 0);
        const materialLabel =
          first.materialUsages?.[0]?.materialName ||
          materials.find((entry) => entry.id === first.materialId)?.name ||
          "PLA Pro";
        const quotePayload = buildQuotePayload({
          clientName: customer.name ?? "Cliente",
          phone: customer.whatsapp || customer.phone || "",
          customerId: customer.id,
          pieceName: first.name,
          materialLabel,
          weight: totalGrams,
          printTime: "",
          quantity: totalQuantity,
          price: total,
          unitPrice: total / Math.max(1, totalQuantity),
          materialUsages: usages,
          customerNotes,
          notes: internalNotes,
          validUntil: validUntil || undefined,
          imageUrl: first.image || undefined,
        });
        await addDoc(collection(db, "quotes"), {
          ...quotePayload,
          ...common,
          source: "manual",
          infill: first.infill ?? 20,
        });
        toast.success("Orçamento manual criado.");
      }
      await onSaved();
      onClose();
    } catch (error) {
      console.error(error);
      toast.error("Não foi possível salvar. Verifique sua permissão de administrador.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModal
      onClose={onClose}
      size="xl"
      eyebrow="Venda assistida"
      title="Montador manual"
      description="Crie a proposta ou pedido e registre o consumo de produção no mesmo fluxo."
      closeLabel="Fechar montador manual"
      footer={
        <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="min-h-11 rounded-xl border-white/12 px-4 text-xs"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form="manual-sale-form"
            disabled={saving || !items.length}
            className="min-h-11 rounded-xl px-5 text-xs font-semibold shadow-none"
          >
            {saving ? "Salvando..." : mode === "order" ? "Criar pedido" : "Criar orçamento"}
          </Button>
        </div>
      }
    >
      <form id="manual-sale-form" onSubmit={submit} className="space-y-5">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/75">Tipo</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "order" | "quote")}
              className={fieldClass}
            >
              <option value="order">Criar pedido</option>
              <option value="quote">Criar orçamento</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/75">Cliente</label>
            <select
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={fieldClass}
            >
              <option value="">Selecione o cliente</option>
              {customers.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name} {entry.email ? `- ${entry.email}` : ""}
                </option>
              ))}
            </select>
          </div>
          {mode === "quote" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-white/75">Validade</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className={fieldClass}
                title="Validade do orçamento"
              />
            </div>
          )}
        </div>

        {mode === "order" && (
          <div className="grid gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-white/75">
                Situação financeira inicial
              </label>
              <select
                value={initialPaymentMode}
                onChange={(e) => setInitialPaymentMode(e.target.value as "PENDING" | "PAID")}
                className={fieldClass}
              >
                <option value="PENDING">A receber (padrão)</option>
                <option value="PAID">Pago integralmente</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-white/75">
                Etapa inicial de produção
              </label>
              <select
                value={releaseToQueue ? "QUEUE" : "PENDING_PAYMENT"}
                onChange={(e) => setReleaseToQueue(e.target.value === "QUEUE")}
                className={fieldClass}
              >
                <option value="PENDING_PAYMENT">Aguardando liberação</option>
                <option value="QUEUE">Liberar direto para fila (reserva estoque)</option>
              </select>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-white">Adicionar item</h3>
            <p className="mt-0.5 text-xs text-white/55">
              Use o catálogo ou descreva uma peça personalizada.
            </p>
          </div>
          <div className="mb-3 grid gap-3 md:grid-cols-5">
            <select
              value={catalogSelectValue}
              onChange={(e) => addCatalogProduct(e.target.value)}
              className={fieldClass}
              aria-label="Selecionar produto do catálogo"
            >
              <option value="">Usar produto do catálogo...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Item personalizado"
              aria-label="Nome do item"
              className={fieldClass}
            />
            <NumberField
              min={0}
              step={0.01}
              value={price}
              onChange={setPrice}
              placeholder="Valor unitário"
              aria-label="Valor unitário"
              className={fieldClass}
            />
            <NumberField
              min={1}
              value={quantity}
              onChange={setQuantity}
              placeholder="Quantidade"
              aria-label="Quantidade"
              className={fieldClass}
            />
            <Button
              type="button"
              onClick={addItem}
              className="min-h-11 rounded-xl px-3 text-xs font-semibold shadow-none"
            >
              <Plus className="h-4 w-4" /> Adicionar
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <select
              value={materialId}
              onChange={(e) => setMaterialId(e.target.value)}
              aria-label="Filamento utilizado"
              className={fieldClass}
            >
              <option value="">Sem consumo informado</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({Math.max(0, (m.stockGrams ?? 0) - (m.reservedGrams ?? 0))}g livres)
                </option>
              ))}
            </select>
            <NumberField
              min={0}
              value={grams}
              onChange={setGrams}
              placeholder="Consumo total deste item (g)"
              aria-label="Consumo estimado em gramas"
              className={fieldClass}
            />
          </div>
        </div>

        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 text-xs"
            >
              <div className="flex min-w-0 items-center gap-3">
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-11 w-11 shrink-0 rounded-lg border border-white/10 object-cover"
                  />
                )}
                <div className="min-w-0">
                  <strong className="block truncate font-semibold text-white">
                    {item.quantity}x {item.name}
                  </strong>
                  <p className="mt-0.5 text-white/55">
                    R$ {item.price.toFixed(2)}{" "}
                    {item.materialUsages?.[0]
                      ? `• ${item.materialUsages[0].materialName}: ${item.materialUsages[0].estimatedGrams}g`
                      : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={`Remover ${item.name}`}
                onClick={() =>
                  setItems((current) => current.filter((entry) => entry.id !== item.id))
                }
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-red-300 transition hover:bg-red-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {!items.length && (
            <p className="rounded-xl border border-dashed border-white/[0.1] py-6 text-center text-xs text-white/50">
              Nenhum item adicionado.
            </p>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/75">
              Observações ao cliente
            </label>
            <textarea
              rows={2}
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="Visíveis na proposta ou pedido"
              className="admin-input w-full"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/75">
              Observações internas
            </label>
            <textarea
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Anotações de produção"
              className="admin-input w-full"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/75">
              Desconto (R$)
            </label>
            <NumberField
              min={0}
              step={0.01}
              value={discount}
              onChange={setDiscount}
              placeholder="0,00"
              className={fieldClass}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/75">Frete (R$)</label>
            <NumberField
              min={0}
              step={0.01}
              value={shippingRate}
              onChange={setShippingRate}
              placeholder="0,00"
              className={fieldClass}
            />
          </div>
          <div className="flex flex-col justify-center rounded-xl border border-blue-400/20 bg-blue-500/[0.08] px-4 py-3 text-right">
            <span className="text-xs font-medium text-blue-200/80">Total</span>
            <p className="font-mono text-base font-bold tabular-nums text-white">
              R$ {total.toFixed(2)}
            </p>
          </div>
        </div>
      </form>
    </AdminModal>
  );
}
