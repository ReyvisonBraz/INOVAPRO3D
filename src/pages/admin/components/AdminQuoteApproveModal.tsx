import { useState, type FormEvent } from "react";
import { CheckCircle2, Factory, Wallet } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { NumberField } from "../../../components/ui/NumberField";
import { formatBRL } from "../../../lib/pricing";
import type { Quote } from "../../../types/domain";
import type { QuoteApprovalOptions } from "../hooks/useQuoteAdmin";
import { AdminModal } from "./AdminModal";

interface AdminQuoteApproveModalProps {
  quote: Quote;
  overrideTotal?: number;
  overridePaymentTerms?: string;
  isApproving: boolean;
  onClose: () => void;
  onConfirm: (options: QuoteApprovalOptions) => Promise<void> | void;
}

export function AdminQuoteApproveModal({
  quote,
  overrideTotal,
  overridePaymentTerms,
  isApproving,
  onClose,
  onConfirm,
}: AdminQuoteApproveModalProps) {
  const total = Math.max(
    0,
    Number((overrideTotal ?? (quote.total || quote.estimatedPrice || 0)).toFixed(2)),
  );
  const half = Number((total * 0.5).toFixed(2));

  const [paymentTerms, setPaymentTerms] = useState(
    overridePaymentTerms !== undefined ? overridePaymentTerms : quote.paymentTerms || "",
  );
  const [releaseToQueue, setReleaseToQueue] = useState(false);
  const [paymentMode, setPaymentMode] = useState<"PENDING" | "PARTIAL" | "PAID">("PENDING");
  const [partialAmount, setPartialAmount] = useState<number>(half);

  const partialInvalid =
    paymentMode === "PARTIAL" &&
    (!Number.isFinite(partialAmount) || partialAmount <= 0 || partialAmount >= total);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (partialInvalid || isApproving) return;
    await onConfirm({
      releaseToQueue,
      paymentMode,
      paidAmount: paymentMode === "PARTIAL" ? partialAmount : undefined,
      paymentTerms: paymentTerms.trim(),
    });
  };

  return (
    <AdminModal
      onClose={onClose}
      size="md"
      zIndexClass="z-[140]"
      eyebrow="Aprovação comercial"
      title="Aprovar e criar pedido"
      description="Defina separadamente a liberação de produção e a situação financeira."
      closeLabel="Fechar aprovação"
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
            form="approve-quote-form"
            disabled={isApproving || partialInvalid || total <= 0}
            className="min-h-11 rounded-xl bg-emerald-600 px-5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isApproving ? "Criando pedido..." : "Aprovar e criar pedido"}
          </Button>
        </div>
      }
    >
      <form
        id="approve-quote-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-5"
      >
        <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{quote.fileName}</p>
            <p className="mt-0.5 truncate text-xs text-white/60">
              {quote.userName || "Cliente"} · #{quote.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs font-medium text-white/55">Valor total</p>
            <p className="font-mono text-lg font-bold tabular-nums text-white">
              {formatBRL(total)}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="approve-payment-terms"
            className="block text-xs font-semibold text-white/85"
          >
            Condição de pagamento combinada
          </label>
          <input
            id="approve-payment-terms"
            type="text"
            value={paymentTerms}
            onChange={(event) => setPaymentTerms(event.target.value)}
            placeholder="Ex.: 50% entrada via Pix + 50% na entrega"
            className="admin-input min-h-11 w-full"
          />
        </div>

        <div className="space-y-2.5">
          <p className="flex items-center gap-2 text-xs font-semibold text-white/85">
            <Factory className="h-4 w-4 text-blue-300" /> Produção inicial
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setReleaseToQueue(false)}
              className={`min-h-12 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                !releaseToQueue
                  ? "border-blue-400/50 bg-blue-500/15 text-white"
                  : "border-white/10 bg-white/[0.02] text-white/70 hover:border-white/20 hover:text-white"
              }`}
            >
              <span className="block font-semibold">Aguardar liberação / pagamento</span>
              <span className="mt-0.5 block text-xs opacity-75">Não reserva filamento ainda.</span>
            </button>
            <button
              type="button"
              onClick={() => setReleaseToQueue(true)}
              className={`min-h-12 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                releaseToQueue
                  ? "border-blue-400/50 bg-blue-500/15 text-white"
                  : "border-white/10 bg-white/[0.02] text-white/70 hover:border-white/20 hover:text-white"
              }`}
            >
              <span className="block font-semibold">Liberar para fila agora</span>
              <span className="mt-0.5 block text-xs opacity-75">Reserva o filamento estimado.</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="flex items-center gap-2 text-xs font-semibold text-white/85">
            <Wallet className="h-4 w-4 text-emerald-300" /> Situação financeira inicial
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {(
              [
                { id: "PENDING", label: "A receber", desc: "Padrão (sem baixa)" },
                { id: "PARTIAL", label: "Entrada parcial", desc: "Ex.: 50% Pix" },
                { id: "PAID", label: "Pago integral", desc: "Recebido agora" },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setPaymentMode(option.id)}
                className={`min-h-12 rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                  paymentMode === option.id
                    ? option.id === "PAID"
                      ? "border-emerald-400/50 bg-emerald-500/15 text-white"
                      : option.id === "PARTIAL"
                        ? "border-sky-400/50 bg-sky-500/15 text-white"
                        : "border-amber-400/50 bg-amber-500/15 text-white"
                    : "border-white/10 bg-white/[0.02] text-white/70 hover:border-white/20 hover:text-white"
                }`}
              >
                <span className="block font-semibold">{option.label}</span>
                <span className="mt-0.5 block text-xs opacity-75">{option.desc}</span>
              </button>
            ))}
          </div>

          {paymentMode === "PARTIAL" && (
            <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.06] p-3.5">
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[160px] flex-1">
                  <label
                    htmlFor="approve-partial-amount"
                    className="mb-1.5 block text-xs font-medium text-sky-200"
                  >
                    Valor da entrada recebida (R$)
                  </label>
                  <NumberField
                    id="approve-partial-amount"
                    min={0}
                    step={0.01}
                    value={partialAmount}
                    onChange={setPartialAmount}
                    className="admin-input min-h-11 w-full"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPartialAmount(half)}
                  className="min-h-11 rounded-xl border-sky-400/30 px-3 text-xs text-sky-200 hover:bg-sky-500/15"
                >
                  50% ({formatBRL(half)})
                </Button>
              </div>
              {partialInvalid ? (
                <p className="mt-2 text-xs text-red-300">
                  Informe um valor maior que R$ 0,00 e menor que {formatBRL(total)}.
                </p>
              ) : (
                <p className="mt-2 text-xs text-white/70">
                  Saldo restante a receber:{" "}
                  <strong className="font-mono text-white">
                    {formatBRL(Math.max(0, total - partialAmount))}
                  </strong>
                </p>
              )}
            </div>
          )}
        </div>
      </form>
    </AdminModal>
  );
}
