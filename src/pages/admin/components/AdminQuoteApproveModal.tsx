import { useState, type FormEvent } from "react";
import { CheckCircle2, Factory, Wallet, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { NumberField } from "../../../components/ui/NumberField";
import { formatBRL } from "../../../lib/pricing";
import type { Quote } from "../../../types/domain";
import type { QuoteApprovalOptions } from "../hooks/useQuoteAdmin";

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
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approve-quote-title"
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#11141b] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4 sm:px-6">
          <div>
            <p className="admin-eyebrow">Aprovação comercial</p>
            <h2 id="approve-quote-title" className="text-lg font-semibold text-white">
              Aprovar e criar pedido
            </h2>
            <p className="mt-1 text-xs text-white/55">
              Defina separadamente a liberação de produção e a situação financeira.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/55 transition hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{quote.fileName}</p>
              <p className="mt-0.5 truncate text-xs text-white/55">
                {quote.userName || "Cliente"} · #{quote.id.slice(0, 8).toUpperCase()}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[11px] font-medium uppercase tracking-wide text-white/45">
                Valor total
              </p>
              <p className="font-mono text-lg font-bold tabular-nums text-white">
                {formatBRL(total)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="approve-payment-terms"
              className="block text-xs font-semibold text-white/80"
            >
              Condição de pagamento combinada
            </label>
            <input
              id="approve-payment-terms"
              type="text"
              value={paymentTerms}
              onChange={(event) => setPaymentTerms(event.target.value)}
              placeholder="Ex.: 50% entrada via Pix + 50% na entrega"
              className="admin-input w-full"
            />
          </div>

          <div className="space-y-2.5">
            <p className="flex items-center gap-2 text-xs font-semibold text-white/85">
              <Factory className="h-3.5 w-3.5 text-blue-300" /> Produção inicial
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setReleaseToQueue(false)}
                className={`min-h-11 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                  !releaseToQueue
                    ? "border-blue-400/50 bg-blue-500/15 text-white"
                    : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/20 hover:text-white"
                }`}
              >
                <span className="block font-semibold">Aguardar liberação / pagamento</span>
                <span className="mt-0.5 block text-[11px] opacity-75">
                  Não reserva filamento ainda.
                </span>
              </button>
              <button
                type="button"
                onClick={() => setReleaseToQueue(true)}
                className={`min-h-11 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                  releaseToQueue
                    ? "border-blue-400/50 bg-blue-500/15 text-white"
                    : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/20 hover:text-white"
                }`}
              >
                <span className="block font-semibold">Liberar para fila de produção agora</span>
                <span className="mt-0.5 block text-[11px] opacity-75">
                  Reserva o filamento estimado.
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="flex items-center gap-2 text-xs font-semibold text-white/85">
              <Wallet className="h-3.5 w-3.5 text-emerald-300" /> Situação financeira inicial
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  { id: "PENDING", label: "A receber", desc: "Padrão (sem baixa)" },
                  { id: "PARTIAL", label: "Entrada parcial", desc: "Ex.: 50% Pix" },
                  { id: "PAID", label: "Pago integralmente", desc: "Recebido agora" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPaymentMode(option.id)}
                  className={`min-h-11 rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                    paymentMode === option.id
                      ? option.id === "PAID"
                        ? "border-emerald-400/50 bg-emerald-500/15 text-white"
                        : option.id === "PARTIAL"
                          ? "border-sky-400/50 bg-sky-500/15 text-white"
                          : "border-amber-400/50 bg-amber-500/15 text-white"
                      : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/20 hover:text-white"
                  }`}
                >
                  <span className="block font-semibold">{option.label}</span>
                  <span className="mt-0.5 block text-[11px] opacity-75">{option.desc}</span>
                </button>
              ))}
            </div>

            {paymentMode === "PARTIAL" && (
              <div className="rounded-xl border border-sky-400/20 bg-sky-500/[0.06] p-3.5">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[160px] flex-1">
                    <label
                      htmlFor="approve-partial-amount"
                      className="mb-1 block text-[11px] font-medium text-sky-200"
                    >
                      Valor da entrada recebida (R$)
                    </label>
                    <NumberField
                      id="approve-partial-amount"
                      min={0}
                      step={0.01}
                      value={partialAmount}
                      onChange={setPartialAmount}
                      className="admin-input w-full"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPartialAmount(half)}
                    className="h-10 rounded-lg border-sky-400/30 px-3 text-xs text-sky-200 hover:bg-sky-500/15"
                  >
                    50% ({formatBRL(half)})
                  </Button>
                </div>
                {partialInvalid ? (
                  <p className="mt-2 text-[11px] text-red-300">
                    Informe um valor maior que R$ 0,00 e menor que {formatBRL(total)}.
                  </p>
                ) : (
                  <p className="mt-2 text-[11px] text-white/65">
                    Saldo restante a receber:{" "}
                    <strong className="font-mono text-white">
                      {formatBRL(Math.max(0, total - partialAmount))}
                    </strong>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col-reverse justify-end gap-2 border-t border-white/[0.07] bg-black/15 px-5 py-4 sm:flex-row sm:px-6">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="min-h-10 rounded-lg border-white/10 px-4 text-xs"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isApproving || partialInvalid || total <= 0}
            className="min-h-10 rounded-lg bg-emerald-500 px-5 text-xs font-semibold text-white hover:bg-emerald-600"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isApproving ? "Criando pedido..." : "Aprovar e criar pedido"}
          </Button>
        </div>
      </form>
    </div>
  );
}
