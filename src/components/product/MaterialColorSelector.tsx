import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "../../lib/utils";
import { SPRING_PILL, SPRING_TACTILE } from "../../lib/motion";
import {
  FILAMENT_COLORS,
  FILAMENT_FINISHES,
  type FilamentColorOption,
  type FilamentFinish,
} from "../../lib/filamentCatalog";

interface MaterialColorSelectorProps {
  selectedFinish: FilamentFinish;
  selectedColor: FilamentColorOption;
  onFinishChange: (finish: FilamentFinish) => void;
  onColorChange: (color: FilamentColorOption) => void;
  has3DModel?: boolean;
  onPreview3D?: () => void;
}

export function MaterialColorSelector({
  selectedFinish,
  selectedColor,
  onFinishChange,
  onColorChange,
  has3DModel = false,
  onPreview3D,
}: MaterialColorSelectorProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-dim">
            Acabamento e cor
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {selectedFinish.name} · {selectedColor.name}
          </p>
        </div>
        {has3DModel && onPreview3D && (
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={onPreview3D}
            className="inline-flex min-h-11 items-center rounded-xl border border-primary/25 bg-primary/10 px-3.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
          >
            Ver cor no 3D
          </motion.button>
        )}
      </div>

      {/* Swatches de cor (>= 44x44px) */}
      <div>
        <p className="mb-2 text-xs font-medium text-dim">Escolha a cor desejada</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Cores disponíveis">
          {FILAMENT_COLORS.map((color) => {
            const active = selectedColor.id === color.id;
            return (
              <motion.button
                whileTap={{ scale: 0.9 }}
                key={color.id}
                type="button"
                aria-label={`Cor ${color.name}`}
                aria-pressed={active}
                title={color.name}
                onClick={() => onColorChange(color)}
                className={cn(
                  "relative flex h-11 w-11 items-center justify-center rounded-xl border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  active
                    ? "border-primary ring-2 ring-primary/25"
                    : "border-border-strong hover:border-foreground/50",
                )}
                style={{ backgroundColor: color.hex }}
              >
                {active && (
                  <motion.span
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING_TACTILE}
                    className="inline-flex"
                  >
                    <Check
                      className={cn(
                        "h-4 w-4 stroke-[3]",
                        color.lightSwatch ? "text-slate-900" : "text-white",
                      )}
                    />
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Seletor de acabamento com indicador deslizante layoutId */}
      <div>
        <p className="mb-2 text-xs font-medium text-dim">Tipo de acabamento</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Acabamentos disponíveis">
          {FILAMENT_FINISHES.map((finish) => {
            const active = selectedFinish.id === finish.id;
            return (
              <button
                key={finish.id}
                type="button"
                aria-pressed={active}
                onClick={() => onFinishChange(finish)}
                className={cn(
                  "relative min-h-11 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  active
                    ? "border-primary text-white"
                    : "border-border bg-surface-elevated text-secondary hover:border-border-strong hover:text-foreground",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="finish-tab-pill"
                    transition={SPRING_PILL}
                    className="absolute inset-0 -z-0 rounded-[11px] bg-primary"
                  />
                )}
                <span className="relative z-10">{finish.name}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-dim">
          {selectedFinish.hint} Pequenas variações de tonalidade podem ocorrer conforme o lote do
          filamento.
        </p>
      </div>
    </div>
  );
}
