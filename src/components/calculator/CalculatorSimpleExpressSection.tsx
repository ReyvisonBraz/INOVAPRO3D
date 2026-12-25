import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Clock3,
  Factory,
  RotateCcw,
  Scale,
} from "lucide-react";
import {
  formatBRL,
  machineHourBreakdown,
  parseTimeToHours,
  type MaterialKey,
  type PricingResult,
} from "../../lib/pricing";
import { machineConfigFromPrinter } from "../../lib/printers";
import {
  createEmptyPlate,
  inventoryPricePerGram,
  type CalculatorFilament,
  type CalculatorProject,
  type ManualFilament,
  type ProjectValidationIssue,
} from "../../lib/calculatorProject";
import type { Material, Printer } from "../../types/domain";
import { NumberField } from "../ui/NumberField";

interface CalculatorSimpleExpressSectionProps {
  project: CalculatorProject;
  materials: Material[];
  printers: Printer[];
  selectedPrinterId: string;
  referencePricePerGram: Record<MaterialKey, number>;
  result: PricingResult;
  markupMode: "mult" | "pct";
  retailMarkup: number;
  retailDisplay: number;
  issues?: ProjectValidationIssue[];
  onProjectChange: (next: CalculatorProject) => void;
  onSelectPrinter: (id: string) => void;
  onMarkupModeChange: (mode: "mult" | "pct") => void;
  onRetailMarkupChange: (val: number) => void;
  onOpenFullMode: () => void;
}

const SHORTCUTS: Array<{
  id: ManualFilament["type"];
  label: string;
  key: MaterialKey;
  watts: number;
  defaultPricePerKg: number;
}> = [
  { id: "PLA", label: "PLA", key: "pla", watts: 200, defaultPricePerKg: 117 },
  { id: "PLA_SILK", label: "PLA Silk", key: "pla", watts: 200, defaultPricePerKg: 145 },
  { id: "PETG", label: "PETG", key: "petg", watts: 230, defaultPricePerKg: 137 },
];

const MULT_PRESETS = [1.5, 2, 2.5, 3, 4];
const PCT_PRESETS = [50, 100, 150, 200, 300];

function buildSimpleFilament(
  base: CalculatorFilament | undefined,
  patch: Partial<CalculatorFilament>,
  defaultPriceKg = 117,
): CalculatorFilament {
  const merged: CalculatorFilament = {
    id: base?.id ?? "simple-filament-1",
    materialId: base?.materialId,
    materialName: base?.materialName ?? "PLA Manual",
    materialKey: base?.materialKey ?? "pla",
    totalGrams: base?.totalGrams ?? 0,
    pricePerGram: base?.pricePerGram ?? defaultPriceKg / 1000,
    steadyPowerWatts: base?.steadyPowerWatts ?? 200,
    manual: base?.manual,
    ...patch,
  };
  if (!merged.materialId && !merged.manual) {
    merged.manual = {
      color: "",
      brand: "",
      type: merged.materialKey === "petg" ? "PETG" : "PLA",
      pricePerKg: Math.max(1, Math.round((merged.pricePerGram || 0.117) * 1000) || defaultPriceKg),
    };
  }
  return merged;
}

export function CalculatorSimpleExpressSection({
  project,
  materials,
  printers,
  selectedPrinterId,
  referencePricePerGram,
  result,
  markupMode,
  retailMarkup,
  retailDisplay,
  issues,
  onProjectChange,
  onSelectPrinter,
  onMarkupModeChange,
  onRetailMarkupChange,
  onOpenFullMode,
}: CalculatorSimpleExpressSectionProps) {
  const isComplexProject =
    project.plates.length > 1 || (project.plates[0]?.filaments?.length ?? 0) > 1;

  const activePlate = project.plates[0] ?? createEmptyPlate(1);
  const activeFilament = activePlate.filaments[0];
  const isManual = !activeFilament?.materialId;
  const fallbackPlaKg = Math.round((referencePricePerGram.pla || 0.117) * 1000);
  const defaultPriceKg = fallbackPlaKg || 117;
  const currentManualPriceKg =
    activeFilament?.manual?.pricePerKg ??
    Math.round((activeFilament?.pricePerGram ?? referencePricePerGram.pla ?? 0.117) * 1000);

  const parsedHours = useMemo(
    () => parseTimeToHours(activePlate.totalTime || ""),
    [activePlate.totalTime],
  );
  const totalMinutes = Math.round(parsedHours * 60);
  const hoursValue = Math.floor(totalMinutes / 60);
  const minutesValue = totalMinutes % 60;

  const updatePlate = (patch: Partial<typeof activePlate>) => {
    const nextPlate = { ...activePlate, ...patch };
    onProjectChange({
      ...project,
      plates: [nextPlate, ...project.plates.slice(1)],
    });
  };

  const updateFilament = (nextFilament: CalculatorFilament) => {
    updatePlate({
      type: "SINGLE_COLOR",
      filaments: [nextFilament],
    });
  };

  const handleSelectStockMaterial = (materialId: string) => {
    if (!materialId) {
      updateFilament(
        buildSimpleFilament(
          activeFilament,
          {
            materialId: undefined,
            materialName: "PLA Manual",
            materialKey: "pla",
            pricePerGram: defaultPriceKg / 1000,
            steadyPowerWatts: 200,
            manual: { color: "", brand: "", type: "PLA", pricePerKg: defaultPriceKg },
          },
          defaultPriceKg,
        ),
      );
      return;
    }
    const mat = materials.find((item) => item.id === materialId);
    if (!mat) return;
    const key: MaterialKey = /petg/i.test(`${mat.name} ${mat.type ?? ""}`) ? "petg" : "pla";
    const pricePerGram = inventoryPricePerGram(mat, referencePricePerGram[key] || 0.117);
    updateFilament(
      buildSimpleFilament(
        activeFilament,
        {
          materialId: mat.id,
          materialName: mat.name,
          materialKey: key,
          pricePerGram,
          steadyPowerWatts: key === "petg" ? 230 : 200,
          manual: undefined,
        },
        defaultPriceKg,
      ),
    );
  };

  const handleShortcut = (shortcut: (typeof SHORTCUTS)[number]) => {
    const refKg =
      shortcut.id === "PLA_SILK"
        ? shortcut.defaultPricePerKg
        : Math.round((referencePricePerGram[shortcut.key] || 0) * 1000) ||
          shortcut.defaultPricePerKg;
    updateFilament(
      buildSimpleFilament(
        activeFilament,
        {
          materialId: undefined,
          materialName: `${shortcut.label} Manual`,
          materialKey: shortcut.key,
          pricePerGram: refKg / 1000,
          steadyPowerWatts: shortcut.watts,
          manual: { color: "", brand: "", type: shortcut.id, pricePerKg: refKg },
        },
        defaultPriceKg,
      ),
    );
  };

  const handleTimeChange = (nextHours: number, nextMinutes: number) => {
    const h = Math.max(0, Math.floor(Number(nextHours) || 0));
    const m = Math.max(0, Math.min(59, Math.floor(Number(nextMinutes) || 0)));
    const formatted =
      h === 0 && m === 0 ? "" : h > 0 && m > 0 ? `${h}h ${m}m` : h > 0 ? `${h}h` : `${m}m`;
    updatePlate({ totalTime: formatted });
  };

  if (isComplexProject) {
    return (
      <section className="rounded-[28px] border border-amber-400/30 bg-amber-500/[0.06] p-6 shadow-xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-amber-400/30 bg-amber-400/15 text-amber-200">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <h2 className="text-lg font-black text-white">
              Este projeto usa múltiplas bandejas ou filamentos
            </h2>
            <p className="text-sm leading-relaxed text-white/70">
              Você tem <strong>{project.plates.length} bandeja(s)</strong> configuradas. Para não
              perder nenhum dado do AMS ou das bandejas extras, edite na{" "}
              <strong>Calculadora Completa / Anti-Prejuízo</strong> ou reinicie para um cálculo
              simples de peça única.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={onOpenFullMode}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-xs font-black uppercase tracking-wide text-white transition hover:bg-blue-500"
              >
                Editar na Completa <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onProjectChange({
                    name: project.name,
                    outputQuantity: Math.max(1, project.outputQuantity || 1),
                    plates: [createEmptyPlate(1)],
                  })
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-bold text-white/75 transition hover:border-white/30 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" /> Limpar e iniciar simples
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const baseCost = result.materialCost + result.machineCost + result.energyCost;
  const outputQty = Math.max(1, project.outputQuantity || 1);
  const presets = markupMode === "mult" ? MULT_PRESETS : PCT_PRESETS;
  const activeMaterials = materials.filter((item) => item.inStock !== false);

  return (
    <section className="space-y-5 rounded-[28px] border border-cyan-400/20 bg-[#0d121d] p-5 shadow-[0_24px_90px_rgba(0,0,0,0.3)] sm:p-6">
      <div className="flex flex-col gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-cyan-300">
            Calculadora Simples / Expressa
          </p>
          <h2 className="mt-1 text-xl font-black text-white">
            Filamento + tempo & desgaste × lucro desejado
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenFullMode}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-blue-400/30 bg-blue-500/10 px-3.5 text-xs font-bold text-blue-200 transition hover:bg-blue-500/20 hover:text-white"
        >
          Abrir na Completa <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {issues && issues.length > 0 && (
        <ul
          role="alert"
          className="space-y-1 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200"
        >
          {issues.map((issue) => (
            <li key={issue.path} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-300" />
              <span>{issue.message}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Nome e Quantidade */}
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <label className="space-y-1.5">
          <span className="block text-xs font-bold text-white/80">Nome da peça / projeto</span>
          <input
            type="text"
            value={project.name}
            onChange={(event) => onProjectChange({ ...project, name: event.target.value })}
            placeholder="Ex.: Suporte controle parede"
            className="min-h-11 w-full rounded-xl border border-white/12 bg-black/30 px-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-cyan-400/60"
          />
        </label>
        <label className="space-y-1.5">
          <span className="block text-xs font-bold text-white/80">Quantidade</span>
          <NumberField
            min={1}
            step={1}
            value={outputQty}
            onChange={(qty) =>
              onProjectChange({ ...project, outputQuantity: Math.max(1, Math.floor(qty) || 1) })
            }
            className="min-h-11 w-full rounded-xl border border-white/12 bg-black/30 px-3.5 text-sm font-mono text-white outline-none focus:border-cyan-400/60"
          />
        </label>
      </div>

      {/* Filamento: estoque ou manual + peso */}
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white/80">
            <Scale className="h-4 w-4 text-cyan-300" /> Filamento
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SHORTCUTS.map((shortcut) => (
              <button
                key={shortcut.id}
                type="button"
                onClick={() => handleShortcut(shortcut)}
                className="min-h-8 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[11px] font-bold text-white/75 transition hover:border-cyan-400/40 hover:bg-cyan-500/15 hover:text-white"
              >
                {shortcut.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-white/65">
              Rolo do estoque ou manual
            </span>
            <select
              value={activeFilament?.materialId ?? ""}
              onChange={(event) => handleSelectStockMaterial(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-white/12 bg-[#0b0f18] px-3 text-sm text-white outline-none focus:border-cyan-400/60"
            >
              <option value="">Informar valor manual (R$/kg)</option>
              {activeMaterials.map((mat) => {
                const free = Math.max(0, (mat.stockGrams ?? 0) - (mat.reservedGrams ?? 0));
                return (
                  <option key={mat.id} value={mat.id}>
                    {mat.name} ({free.toFixed(0)}g livres)
                  </option>
                );
              })}
            </select>
          </label>

          {isManual ? (
            <label className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-white/65">
                Preço do rolo (R$/kg)
              </span>
              <NumberField
                min={0}
                step={1}
                value={currentManualPriceKg}
                onChange={(kg) => {
                  const safeKg = Math.max(0, Number(kg) || 0);
                  const currentType = activeFilament?.manual?.type ?? "PLA";
                  const key: MaterialKey = currentType === "PETG" ? "petg" : "pla";
                  updateFilament(
                    buildSimpleFilament(
                      activeFilament,
                      {
                        materialId: undefined,
                        materialName: activeFilament?.materialName || `${currentType} Manual`,
                        materialKey: key,
                        pricePerGram: safeKg / 1000,
                        manual: {
                          color: activeFilament?.manual?.color ?? "",
                          brand: activeFilament?.manual?.brand ?? "",
                          type: currentType,
                          pricePerKg: safeKg,
                        },
                      },
                      defaultPriceKg,
                    ),
                  );
                }}
                className="min-h-11 w-full rounded-xl border border-white/12 bg-black/30 px-3 text-sm font-mono text-white outline-none focus:border-cyan-400/60"
              />
            </label>
          ) : (
            <div className="flex flex-col justify-center rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] px-3 py-2">
              <span className="text-[11px] font-semibold text-emerald-200">Custo do rolo</span>
              <span className="font-mono text-sm font-bold text-white">
                {formatBRL((activeFilament?.pricePerGram ?? 0) * 1000)}/kg
              </span>
            </div>
          )}

          <label className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-white/65">
              Peso gasto (gramas)
            </span>
            <NumberField
              min={0}
              step={0.1}
              value={activeFilament?.totalGrams ?? 0}
              onChange={(grams) =>
                updateFilament(
                  buildSimpleFilament(
                    activeFilament,
                    {
                      totalGrams: Math.max(0, Number(grams) || 0),
                    },
                    defaultPriceKg,
                  ),
                )
              }
              className="min-h-11 w-full rounded-xl border border-white/12 bg-black/30 px-3 text-sm font-mono text-white outline-none focus:border-cyan-400/60"
            />
          </label>
        </div>
      </div>

      {/* Impressora e Tempo */}
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-4">
        <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white/80">
          <Factory className="h-4 w-4 text-blue-300" /> Impressora e tempo
        </p>
        <div className="grid gap-3 md:grid-cols-[1fr_110px_110px]">
          <label className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-white/65">
              Impressora (desgaste / hora)
            </span>
            <select
              value={selectedPrinterId}
              onChange={(event) => onSelectPrinter(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-white/12 bg-[#0b0f18] px-3 text-sm text-white outline-none focus:border-cyan-400/60"
            >
              {printers.length === 0 && (
                <option value="">Máquina padrão configurada em Ajustes</option>
              )}
              {printers
                .filter((p) => p.active !== false || p.id === selectedPrinterId)
                .map((printer) => {
                  const hourly = machineHourBreakdown(machineConfigFromPrinter(printer));
                  return (
                    <option key={printer.id} value={printer.id}>
                      {printer.name} ({formatBRL(hourly.total)}/h)
                    </option>
                  );
                })}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="flex items-center gap-1 text-[11px] font-semibold text-white/65">
              <Clock3 className="h-3 w-3" /> Horas
            </span>
            <NumberField
              min={0}
              step={1}
              value={hoursValue}
              onChange={(h) => handleTimeChange(h, minutesValue)}
              className="min-h-11 w-full rounded-xl border border-white/12 bg-black/30 px-3 text-sm font-mono text-white outline-none focus:border-cyan-400/60"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-white/65">Minutos</span>
            <NumberField
              min={0}
              max={59}
              step={1}
              value={minutesValue}
              onChange={(m) => handleTimeChange(hoursValue, m)}
              className="min-h-11 w-full rounded-xl border border-white/12 bg-black/30 px-3 text-sm font-mono text-white outline-none focus:border-cyan-400/60"
            />
          </label>
        </div>
      </div>

      {/* Lucro desejado */}
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white/80">
            <Calculator className="h-4 w-4 text-emerald-300" /> Lucro desejado (Varejo)
          </p>
          <div className="inline-flex rounded-lg border border-white/10 bg-black/30 p-0.5">
            <button
              type="button"
              onClick={() => onMarkupModeChange("mult")}
              className={`min-h-8 rounded-md px-3 text-xs font-bold transition ${
                markupMode === "mult" ? "bg-cyan-500/25 text-cyan-200" : "text-white/60"
              }`}
            >
              × Multiplicador
            </button>
            <button
              type="button"
              onClick={() => onMarkupModeChange("pct")}
              className={`min-h-8 rounded-md px-3 text-xs font-bold transition ${
                markupMode === "pct" ? "bg-cyan-500/25 text-cyan-200" : "text-white/60"
              }`}
            >
              % Acréscimo
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presets.map((preset) => {
            const targetMult = markupMode === "pct" ? 1 + preset / 100 : preset;
            const active = Math.abs(retailMarkup - targetMult) < 0.01;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onRetailMarkupChange(preset)}
                className={`min-h-10 rounded-xl border px-3.5 text-xs font-bold tabular-nums transition ${
                  active
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                    : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25 hover:text-white"
                }`}
              >
                {markupMode === "pct" ? `+${preset}%` : `${preset}×`}
              </button>
            );
          })}
          <div className="ml-auto flex min-w-[120px] items-center gap-2">
            <NumberField
              min={markupMode === "pct" ? 0 : 1}
              step={markupMode === "pct" ? 5 : 0.1}
              value={retailDisplay}
              onChange={onRetailMarkupChange}
              aria-label={markupMode === "pct" ? "Percentual de acréscimo" : "Multiplicador"}
              className="min-h-10 w-24 rounded-xl border border-white/15 bg-black/35 px-3 text-right font-mono text-sm font-bold text-white outline-none focus:border-emerald-400/60"
            />
            <span className="text-xs font-bold text-white/60">
              {markupMode === "pct" ? "%" : "×"}
            </span>
          </div>
        </div>
      </div>

      {/* Fórmula visível em tempo real */}
      <div className="rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-emerald-500/[0.08] via-[#0e1522] to-cyan-500/[0.06] p-4 sm:p-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
          Conta transparente em tempo real
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-white/80 sm:text-sm">
          <span>
            Filamento <strong className="text-cyan-200">{formatBRL(result.materialCost)}</strong>
          </span>
          <span className="text-white/40">+</span>
          <span>
            Desgaste <strong className="text-blue-200">{formatBRL(result.machineCost)}</strong>
          </span>
          <span className="text-white/40">+</span>
          <span>
            Energia <strong className="text-orange-200">{formatBRL(result.energyCost)}</strong>
          </span>
          <span className="text-white/40">=</span>
          <span>
            Custo base <strong className="text-white">{formatBRL(baseCost)}</strong>
          </span>
        </p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-white/55">
              Preço sugerido (Varejo)
            </p>
            <p className="font-mono text-2xl font-black tabular-nums text-white sm:text-3xl">
              {formatBRL(result.retailTotal)}
            </p>
            {outputQty > 1 && (
              <p className="text-xs text-white/60">
                {formatBRL(result.retailTotal / outputQty)} por unidade ({outputQty} un)
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-white/55">
              Lucro líquido estimado
            </p>
            <p
              className={`font-mono text-xl font-black tabular-nums ${
                result.profitRetail >= 0 ? "text-emerald-300" : "text-red-300"
              }`}
            >
              {formatBRL(result.profitRetail)}{" "}
              <span className="text-xs font-bold opacity-80">
                ({result.profitRetailPct.toFixed(1)}%)
              </span>
            </p>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenFullMode}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-4 text-xs font-bold text-white/80 transition hover:border-blue-400/40 hover:bg-blue-500/10 hover:text-white"
      >
        Precisa de multi-bandeja, AMS, mão de obra ou margem de falha? Abrir Completa
        <ArrowRight className="h-4 w-4" />
      </button>
    </section>
  );
}
