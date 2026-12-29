import { AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "../../../lib/utils";
import { AdminModal } from "./AdminModal";

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
  onConfirm: () => void;
}

interface ConfirmDialogProps {
  state: ConfirmDialogState | null;
  onCancel: () => void;
}

export function ConfirmDialog({ state, onCancel }: ConfirmDialogProps) {
  if (!state?.isOpen) return null;

  return (
    <AdminModal
      onClose={onCancel}
      size="sm"
      zIndexClass="z-[250]"
      title={state.title}
      eyebrow={state.isDanger ? "Atenção" : "Confirmação"}
      closeLabel="Cancelar e fechar"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 rounded-xl border border-white/12 bg-white/[0.04] px-4 text-xs font-semibold text-white/80 transition hover:bg-white/[0.09] hover:text-white sm:min-w-28"
          >
            {state.cancelText || "Cancelar"}
          </button>
          <button
            type="button"
            onClick={state.onConfirm}
            className={cn(
              "min-h-11 rounded-xl px-5 text-xs font-semibold text-white transition active:scale-[0.98] sm:min-w-32",
              state.isDanger
                ? "bg-red-600 hover:bg-red-500"
                : "bg-emerald-600 hover:bg-emerald-500",
            )}
          >
            {state.confirmText || "Confirmar"}
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-4">
        <div
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border",
            state.isDanger
              ? "border-red-500/25 bg-red-500/12 text-red-400"
              : "border-emerald-500/25 bg-emerald-500/12 text-emerald-400",
          )}
        >
          {state.isDanger ? (
            <AlertCircle className="h-6 w-6" />
          ) : (
            <CheckCircle2 className="h-6 w-6" />
          )}
        </div>
        <p className="text-sm leading-relaxed text-white/75">{state.description}</p>
      </div>
    </AdminModal>
  );
}
