import type { RefObject } from "react";
import { motion } from "framer-motion";
import { Calculator, Eraser, Save } from "lucide-react";
import { BrandMark } from "../brand/BrandLogo";
import { SPRING_PILL } from "../../lib/motion";
import { cn } from "../../lib/utils";

interface CalculatorHeaderProps {
  draftSavedAt: string | null;
  printerName?: string;
  quoteId: string;
  mode: "QUICK" | "FULL";
  onModeChange: (mode: "QUICK" | "FULL") => void;
  /** Abre a confirmação de limpeza, ou limpa direto se não houver dados. */
  onClear: () => void;
  /** Recebe o foco de volta quando a confirmação é fechada. */
  clearButtonRef: RefObject<HTMLButtonElement | null>;
}

export function CalculatorHeader({
  draftSavedAt,
  printerName,
  quoteId,
  mode,
  onModeChange,
  onClear,
  clearButtonRef,
}: CalculatorHeaderProps) {
  return (
    <header className="mb-8 flex flex-col gap-5 border-b border-white/[0.08] pb-6 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <BrandMark className="h-8 w-8 shrink-0" />
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-white/70">
            <Calculator className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-black uppercase tracking-tight sm:text-4xl">
            CÁLCULO <span className="text-white">MAKER</span>
            <span className="ml-2 align-middle text-[10px] font-bold tracking-widest text-white/30">
              v6.0
            </span>
          </h1>
        </div>
        <p className="text-sm text-white/50">
          Entenda cada centavo: material, energia, depreciação da máquina e seu lucro real
        </p>
      </div>

      <div className="flex w-full flex-col items-start gap-3 lg:w-auto lg:items-end">
        <div className="flex flex-wrap gap-2 text-[11px] font-bold uppercase tracking-wider text-white/50">
          {draftSavedAt && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-emerald-200"
              title={new Date(draftSavedAt).toLocaleString("pt-BR")}
            >
              <Save className="h-3.5 w-3.5" />
              Rascunho salvo
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1.5 text-cyan-300">
            {printerName ?? "Máquina configurada em Ajustes"}
          </span>
          {quoteId && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/25 bg-blue-400/10 px-3 py-1.5 text-blue-200">
              Editando #{quoteId.slice(0, 8)}
            </span>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Versão da calculadora"
          className="grid w-full grid-cols-1 gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-1.5 backdrop-blur sm:w-auto sm:grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "QUICK"}
            onClick={() => onModeChange("QUICK")}
            className={cn(
              "relative min-h-11 rounded-xl px-4 py-2 text-left transition-colors",
              mode === "QUICK" ? "text-white" : "text-white/65 hover:text-white",
            )}
          >
            {mode === "QUICK" && (
              <motion.span
                layoutId="calc-mode-pill"
                transition={SPRING_PILL}
                className="absolute inset-0 rounded-xl border border-cyan-400/40 bg-cyan-500/20 shadow-[0_0_0_1px_rgba(103,232,249,0.2)]"
              />
            )}
            <span className="relative z-10 block text-xs font-black uppercase tracking-wide text-cyan-200">
              Simples / Expressa
            </span>
            <span className="relative z-10 block text-[11px] font-medium text-white/70">
              Filamento + desgaste + lucro
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "FULL"}
            onClick={() => onModeChange("FULL")}
            className={cn(
              "relative min-h-11 rounded-xl px-4 py-2 text-left transition-colors",
              mode === "FULL" ? "text-white" : "text-white/65 hover:text-white",
            )}
          >
            {mode === "FULL" && (
              <motion.span
                layoutId="calc-mode-pill"
                transition={SPRING_PILL}
                className="absolute inset-0 rounded-xl border border-blue-400/40 bg-blue-500/20 shadow-[0_0_0_1px_rgba(96,165,250,0.2)]"
              />
            )}
            <span className="relative z-10 block text-xs font-black uppercase tracking-wide text-blue-200">
              Completa / Anti-Prejuízo
            </span>
            <span className="relative z-10 block text-[11px] font-medium text-white/70">
              Multi-bandeja, AMS e cenários
            </span>
          </button>
        </div>

        <button
          ref={clearButtonRef}
          type="button"
          onClick={onClear}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 text-xs font-semibold text-white/60 transition hover:border-amber-300/30 hover:bg-amber-400/10 hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
        >
          <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
          Limpar calculadora
        </button>
      </div>
    </header>
  );
}
