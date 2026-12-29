import { useState, type FormEvent } from "react";
import { AlertTriangle, Minus, Plus } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { NumberField } from "../../../components/ui/NumberField";
import { validateStockAdjustment } from "../../../lib/adminLogic";
import { cn } from "../../../lib/utils";
import type { Material } from "../../../types/domain";
import { AdminModal } from "./AdminModal";

interface AdminStockAdjustModalProps {
  material: Material;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (deltaGrams: number, reason: string) => Promise<boolean>;
}

const ENTRY_REASONS = ["Compra / Novo rolo", "Devolução de pedido", "Acerto de inventário"];
const EXIT_REASONS = ["Perda / Falha de impressão", "Uso interno / Teste", "Acerto de inventário"];

export function AdminStockAdjustModal({
  material,
  isSaving,
  onClose,
  onSubmit,
}: AdminStockAdjustModalProps) {
  const [direction, setDirection] = useState<"IN" | "OUT">("IN");
  const [grams, setGrams] = useState<number>(1000);
  const [reason, setReason] = useState("Compra / Novo rolo");

  const currentStock = Math.max(0, Number(material.stockGrams) || 0);
  const reserved = Math.max(0, Number(material.reservedGrams) || 0);
  const currentAvailable = currentStock - reserved;
  const signedDelta = direction === "IN" ? Math.abs(grams || 0) : -Math.abs(grams || 0);
  const preview = validateStockAdjustment(material, signedDelta, reason);

  const handleDirection = (next: "IN" | "OUT") => {
    setDirection(next);
    setReason(next === "IN" ? ENTRY_REASONS[0] : EXIT_REASONS[0]);
  };

  const applyQuickChip = (delta: number) => {
    setDirection(delta >= 0 ? "IN" : "OUT");
    setGrams(Math.abs(delta));
    setReason(delta >= 0 ? ENTRY_REASONS[0] : EXIT_REASONS[0]);
  };

  const handleFormSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!preview.ok || isSaving) return;
    await onSubmit(preview.deltaGrams, preview.reason);
  };

  const quickReasons = direction === "IN" ? ENTRY_REASONS : EXIT_REASONS;

  return (
    <AdminModal
      onClose={onClose}
      size="sm"
      eyebrow="Movimentação de estoque"
      title={material.name}
      description={`Saldo físico: ${currentStock}g · Reservado: ${reserved}g · Disponível: ${currentAvailable}g`}
      closeLabel="Fechar ajuste de estoque"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
            className="min-h-11 rounded-xl border-white/15 px-4 text-xs text-white/80 hover:bg-white/[0.06]"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form="stock-adjust-form"
            disabled={!preview.ok || isSaving}
            className={cn(
              "min-h-11 rounded-xl px-5 text-xs font-semibold text-white",
              direction === "IN"
                ? "bg-emerald-600 hover:bg-emerald-500"
                : "bg-amber-600 hover:bg-amber-500",
            )}
          >
            {isSaving
              ? "Registrando..."
              : direction === "IN"
                ? `Registrar entrada (+${Math.round(Math.abs(grams || 0))}g)`
                : `Registrar saída (-${Math.round(Math.abs(grams || 0))}g)`}
          </Button>
        </div>
      }
    >
      <form id="stock-adjust-form" onSubmit={(e) => void handleFormSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleDirection("IN")}
            className={cn(
              "flex min-h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition",
              direction === "IN"
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-100"
                : "border-white/10 bg-white/[0.03] text-white/65 hover:text-white",
            )}
          >
            <Plus className="h-4 w-4" /> Entrada
          </button>
          <button
            type="button"
            onClick={() => handleDirection("OUT")}
            className={cn(
              "flex min-h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition",
              direction === "OUT"
                ? "border-amber-400/50 bg-amber-500/15 text-amber-100"
                : "border-white/10 bg-white/[0.03] text-white/65 hover:text-white",
            )}
          >
            <Minus className="h-4 w-4" /> Saída
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {[1000, 500, -100, -250].map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => applyQuickChip(chip)}
              className="min-h-10 rounded-lg border border-white/12 bg-white/[0.04] px-3 font-mono text-xs font-semibold text-white/80 transition hover:border-blue-400/40 hover:bg-blue-500/10 hover:text-white"
            >
              {chip > 0 ? `+${chip}g` : `${chip}g`}
            </button>
          ))}
        </div>

        <div>
          <label
            htmlFor="stock-adjust-grams"
            className="mb-1.5 block text-xs font-semibold text-white/80"
          >
            Quantidade (gramas)
          </label>
          <NumberField
            id="stock-adjust-grams"
            min={0}
            step={1}
            value={grams}
            onChange={(value) => setGrams(Math.max(0, value))}
            className="admin-input min-h-11 w-full font-mono"
          />
        </div>

        <div>
          <label
            htmlFor="stock-adjust-reason"
            className="mb-1.5 block text-xs font-semibold text-white/80"
          >
            Motivo da movimentação
          </label>
          <input
            id="stock-adjust-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Descreva o motivo..."
            className="admin-input min-h-11 w-full"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quickReasons.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setReason(item)}
                className={cn(
                  "min-h-9 rounded-lg border px-2.5 text-xs transition",
                  reason === item
                    ? "border-blue-400/45 bg-blue-500/15 text-blue-100"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white",
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {preview.ok ? (
          <div className="space-y-2 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5">
            <div className="grid grid-cols-2 gap-3 text-center">
              <div>
                <p className="text-xs text-white/55">Novo físico</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-white">
                  {preview.nextStockGrams}g
                </p>
              </div>
              <div>
                <p className="text-xs text-white/55">Novo disponível</p>
                <p
                  className={cn(
                    "mt-0.5 font-mono text-sm font-bold",
                    preview.nextAvailableGrams < 0 ? "text-amber-300" : "text-emerald-300",
                  )}
                >
                  {preview.nextAvailableGrams}g
                </p>
              </div>
            </div>
            {preview.warning && (
              <p className="flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {preview.warning}
              </p>
            )}
          </div>
        ) : (
          <p className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {preview.error}
          </p>
        )}
      </form>
    </AdminModal>
  );
}
