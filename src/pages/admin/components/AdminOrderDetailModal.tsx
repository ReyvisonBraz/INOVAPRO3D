import { useState } from "react";
import { CheckCircle2, Copy, Trash2, Truck, Wallet, X } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { OrderItemThumb } from "../../../components/ui/OrderItemThumb";
import { Button } from "../../../components/ui/Button";
import { NumberField } from "../../../components/ui/NumberField";
import { formatBRL } from "../../../lib/pricing";
import {
  derivePaymentSummary,
  PRODUCTION_STAGE_COLORS,
  PRODUCTION_STAGE_LABELS,
} from "../../../lib/paymentState";
import type { Order, OrderItem, OrderStatus } from "../../../types/domain";

export interface RecordOrderPaymentInput {
  mode: "FULL" | "PARTIAL" | "RESET";
  amount?: number;
  paymentTerms?: string;
}

interface AdminOrderDetailModalProps {
  order: Order;
  editingItems: boolean;
  editedItems: OrderItem[];
  onClose: () => void;
  onChangeStatus: (status: string) => void;
  onRecordPayment?: (input: RecordOrderPaymentInput) => Promise<void> | void;
  onCancelOrder: () => void;
  onDeleteOrder: () => void;
  onUpdateTracking: (trackingCode: string) => void;
  onToggleItemEditing: () => void;
  onUpdateEditedItem: (index: number, patch: Partial<OrderItem>) => void;
}

const EDITABLE_PRODUCTION_STAGES: OrderStatus[] = [
  "PENDING_PAYMENT",
  "QUEUE",
  "SLICING",
  "PRINTING",
  "FINISHING",
  "READY",
  "SHIPPED",
  "COMPLETED",
  "CANCELED",
];

export function AdminOrderDetailModal({
  order,
  editingItems,
  editedItems,
  onClose,
  onChangeStatus,
  onRecordPayment,
  onCancelOrder,
  onDeleteOrder,
  onUpdateTracking,
  onToggleItemEditing,
  onUpdateEditedItem,
}: AdminOrderDetailModalProps) {
  const payment = derivePaymentSummary(order);
  const [partialAmount, setPartialAmount] = useState<number>(
    payment.isPartial ? payment.paidAmount : Math.round((payment.totalAmount / 2) * 100) / 100,
  );
  const [paymentTermsDraft, setPaymentTermsDraft] = useState(order.paymentTerms || "");
  const [savingPayment, setSavingPayment] = useState(false);

  const stageOptions =
    order.status === "PAID"
      ? (["PAID", ...EDITABLE_PRODUCTION_STAGES] as OrderStatus[])
      : EDITABLE_PRODUCTION_STAGES;

  const canResetManual =
    !(
      order.paymentProvider === "mercadopago" &&
      order.paymentStatus === "APPROVED" &&
      order.paymentId
    ) &&
    (payment.isPaid || payment.isPartial);

  const copyProtocol = async () => {
    try {
      await navigator.clipboard.writeText(order.id);
      toast.success("Protocolo copiado!");
    } catch {
      toast.error("Não foi possível copiar o protocolo.");
    }
  };

  const applyPayment = async (input: RecordOrderPaymentInput) => {
    if (!onRecordPayment || savingPayment) return;
    setSavingPayment(true);
    try {
      await onRecordPayment({
        ...input,
        paymentTerms: paymentTermsDraft.trim(),
      });
    } finally {
      setSavingPayment(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/85 p-3 backdrop-blur-xl sm:p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        role="dialog"
        aria-modal="true"
        aria-label={`Detalhes do pedido ${order.id.slice(0, 8)}`}
        className="relative my-auto flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0d1119] lg:flex-row"
      >
        {/* Left: Core data & independent axes */}
        <div className="flex flex-col gap-6 overflow-y-auto border-b border-white/[0.08] bg-[#10151f] p-5 sm:p-7 lg:w-[400px] lg:shrink-0 lg:border-b-0 lg:border-r">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-blue-300">Pedido</p>
              <div className="mt-1 flex items-center gap-2">
                <h2 className="truncate font-mono text-2xl font-bold text-white">
                  #{order.id.slice(0, 10)}
                </h2>
                <button
                  type="button"
                  onClick={() => void copyProtocol()}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/70 transition hover:bg-white/[0.1] hover:text-white"
                  aria-label="Copiar protocolo completo"
                  title="Copiar protocolo completo"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span
                  className={`rounded-md border px-2.5 py-0.5 text-xs font-medium ${PRODUCTION_STAGE_COLORS[order.status]}`}
                >
                  {PRODUCTION_STAGE_LABELS[order.status]}
                </span>
                <span
                  className={`rounded-md border px-2.5 py-0.5 text-xs font-medium ${payment.badgeClassName}`}
                >
                  {payment.label}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-white/70 transition hover:bg-white/[0.1] hover:text-white"
              aria-label="Fechar detalhes do pedido"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Eixo 1: Produção */}
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
            <label
              htmlFor="order-stage-select"
              className="mb-2 block text-xs font-semibold text-white/80"
            >
              Etapa de Produção
            </label>
            <select
              id="order-stage-select"
              value={order.status}
              onChange={(e) => onChangeStatus(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-white/15 bg-[#090d14] px-3 text-sm font-semibold text-white outline-none focus:border-blue-400"
            >
              {stageOptions.map((stage) => (
                <option key={stage} value={stage} className="bg-[#090d14] text-white">
                  {PRODUCTION_STAGE_LABELS[stage]}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-white/45">
              Alterar a etapa movimenta o estoque sem mudar o status financeiro.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-10 rounded-xl border-red-500/25 text-xs font-semibold text-red-300 hover:bg-red-500 hover:text-white"
                onClick={onCancelOrder}
              >
                Cancelar pedido
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-10 rounded-xl border-red-500/25 text-xs font-semibold text-red-300 hover:bg-red-500 hover:text-white"
                onClick={onDeleteOrder}
              >
                <Trash2 className="h-3.5 w-3.5" /> Lixeira
              </Button>
            </div>
          </div>

          {/* Eixo 2: Situação Financeira */}
          <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-xs font-semibold text-white/85">
                <Wallet className="h-4 w-4 text-emerald-300" /> Situação Financeira
              </p>
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${payment.badgeClassName}`}
              >
                {payment.shortLabel}
              </span>
            </div>

            <dl className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.06] bg-black/25 p-3 text-center">
              <div>
                <dt className="text-[11px] text-white/45">Total</dt>
                <dd className="mt-0.5 font-mono text-xs font-bold text-white">
                  {formatBRL(payment.totalAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-white/45">Recebido</dt>
                <dd className="mt-0.5 font-mono text-xs font-bold text-emerald-300">
                  {formatBRL(payment.paidAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-white/45">Saldo</dt>
                <dd className="mt-0.5 font-mono text-xs font-bold text-amber-300">
                  {formatBRL(payment.balanceDue)}
                </dd>
              </div>
            </dl>

            <div>
              <label
                htmlFor="order-payment-terms"
                className="mb-1.5 block text-xs font-medium text-white/60"
              >
                Condição de pagamento
              </label>
              <input
                id="order-payment-terms"
                value={paymentTermsDraft}
                onChange={(e) => setPaymentTermsDraft(e.target.value)}
                placeholder="Ex.: 50% entrada + 50% na entrega"
                className="min-h-10 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-xs text-white outline-none focus:border-blue-400"
              />
            </div>

            {onRecordPayment && !payment.isOnHold && (
              <div className="space-y-2.5 pt-1">
                {!payment.isPaid && (
                  <Button
                    type="button"
                    disabled={savingPayment}
                    onClick={() => void applyPayment({ mode: "FULL" })}
                    className="min-h-10 w-full rounded-xl bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Confirmar pagamento total
                  </Button>
                )}

                {!payment.isPaid && payment.totalAmount > 0 && (
                  <div className="rounded-xl border border-white/[0.08] bg-black/20 p-2.5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-white/65">
                        Valor parcial recebido (R$)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPartialAmount(Math.round((payment.totalAmount / 2) * 100) / 100)
                        }
                        className="rounded-md border border-sky-400/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/20"
                      >
                        50%
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <NumberField
                        min={0}
                        step={0.01}
                        value={partialAmount}
                        onChange={setPartialAmount}
                        className="min-h-10 flex-1 rounded-lg border border-white/10 bg-[#090d14] px-3 font-mono text-xs text-white outline-none focus:border-sky-400"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={
                          savingPayment ||
                          partialAmount <= 0 ||
                          partialAmount >= payment.totalAmount
                        }
                        onClick={() =>
                          void applyPayment({ mode: "PARTIAL", amount: partialAmount })
                        }
                        className="min-h-10 rounded-lg border-sky-400/30 px-3 text-xs font-semibold text-sky-200 hover:bg-sky-500/15"
                      >
                        Registrar
                      </Button>
                    </div>
                  </div>
                )}

                {canResetManual && (
                  <button
                    type="button"
                    disabled={savingPayment}
                    onClick={() => void applyPayment({ mode: "RESET" })}
                    className="w-full rounded-xl border border-white/10 py-2 text-xs font-medium text-white/60 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    Marcar como A receber
                  </button>
                )}
              </div>
            )}

            {payment.isOnHold && (
              <p className="rounded-xl border border-red-400/25 bg-red-500/10 p-3 text-xs text-red-200">
                Pedido retido por estorno ou contestação financeira. Baixa manual bloqueada até
                revisão.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
            <p className="mb-2 text-xs font-semibold text-white/60">Cliente</p>
            <p className="text-sm font-semibold text-white">{order.userName || "Cliente"}</p>
            {order.userEmail && <p className="text-xs text-white/55">{order.userEmail}</p>}
            {order.phone && <p className="mt-1 font-mono text-xs text-white/55">{order.phone}</p>}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="order-tracking-input"
              className="block text-xs font-semibold text-white/65"
            >
              Rastreamento / Logística
            </label>
            <div className="flex gap-2">
              <input
                id="order-tracking-input"
                placeholder="Código de rastreio"
                defaultValue={order.trackingCode}
                onBlur={(e) => onUpdateTracking(e.target.value)}
                className="min-h-10 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white outline-none focus:border-blue-400"
              />
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-white/60">
                <Truck className="h-4 w-4" />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Items */}
        <div className="flex-1 overflow-y-auto bg-[#080b12] p-5 no-scrollbar sm:p-8">
          <div className="mb-6 flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Itens do pedido</h3>
              {order.printerName && (
                <p className="mt-0.5 text-xs text-white/50">Impressora: {order.printerName}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onToggleItemEditing}
              className={`min-h-10 rounded-xl px-4 text-xs font-semibold transition ${
                editingItems
                  ? "bg-blue-600 text-white hover:bg-blue-500"
                  : "border border-blue-400/25 text-blue-300 hover:bg-blue-500/10"
              }`}
            >
              {editingItems ? "Salvar alterações" : "Editar itens"}
            </button>
          </div>
          <div className="space-y-3">
            {order.items?.map((item: OrderItem, idx: number) => {
              const editItem = editingItems ? editedItems[idx] : item;
              return (
                <div
                  key={idx}
                  className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/[0.07] bg-[#10151f] p-4"
                >
                  <OrderItemThumb
                    src={item.image}
                    name={item.name}
                    className="h-16 w-16 rounded-xl border border-white/10"
                  />
                  <div className="min-w-[180px] flex-1">
                    {editingItems ? (
                      <input
                        value={editItem.name}
                        onChange={(e) => onUpdateEditedItem(idx, { name: e.target.value })}
                        className="mb-2 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm font-semibold text-white outline-none focus:border-blue-400"
                      />
                    ) : (
                      <p className="text-sm font-semibold text-white">{item.name}</p>
                    )}
                    <p className="text-xs text-white/55">
                      {item.options?.material || item.materialId || "Material padrão"}
                      {item.options?.infill !== undefined
                        ? ` · Infill ${item.options.infill}%`
                        : ""}
                      {item.options?.printTime ? ` · ${item.options.printTime}` : ""}
                    </p>
                    {item.options?.adminNotes && (
                      <p className="mt-1 text-xs text-blue-300/80">{item.options.adminNotes}</p>
                    )}
                    {editingItems ? (
                      <div className="mt-2 flex items-center gap-2">
                        <label className="text-xs text-white/55">Qtd:</label>
                        <NumberField
                          min={1}
                          value={editItem.quantity}
                          onChange={(quantity) => onUpdateEditedItem(idx, { quantity })}
                          className="w-20 rounded-lg border border-white/15 bg-black/40 p-1.5 text-center text-xs font-bold text-white outline-none focus:border-blue-400"
                        />
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-white/60">Quantidade: {item.quantity}</p>
                    )}
                  </div>
                  {editingItems ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="text-xs text-white/50">R$</span>
                      <NumberField
                        min={0}
                        step={0.01}
                        value={editItem.price}
                        onChange={(price) => onUpdateEditedItem(idx, { price })}
                        className="w-24 rounded-lg border border-white/15 bg-black/40 p-2 text-right font-mono text-xs font-bold text-white outline-none focus:border-blue-400"
                      />
                    </div>
                  ) : (
                    <p className="shrink-0 font-mono text-sm font-bold text-white">
                      {formatBRL(item.price || 0)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          {order.notes && (
            <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
              <p className="text-xs font-semibold text-white/60">Observações do pedido</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-white/80">{order.notes}</p>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
