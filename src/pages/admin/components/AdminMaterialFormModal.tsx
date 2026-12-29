import type { Dispatch, FormEventHandler, SetStateAction } from "react";
import { Button } from "../../../components/ui/Button";
import { NumInput } from "../../../lib/adminHelpers";
import type { MaterialDraft } from "../../../services/inventory";
import { AdminModal } from "./AdminModal";

interface AdminMaterialFormModalProps {
  material: MaterialDraft;
  setMaterial: Dispatch<SetStateAction<MaterialDraft>>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
  /** Quando presente, o formulário edita o filamento em vez de criar um novo. */
  isEditing?: boolean;
  isSubmitting?: boolean;
}

export function AdminMaterialFormModal({
  material,
  setMaterial,
  onSubmit,
  onClose,
  isEditing = false,
  isSubmitting = false,
}: AdminMaterialFormModalProps) {
  return (
    <AdminModal
      onClose={onClose}
      size="md"
      eyebrow="Estoque de filamentos"
      title={isEditing ? "Editar material" : "Novo material"}
      closeLabel="Fechar formulário de material"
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
            form="material-form"
            disabled={isSubmitting}
            className="min-h-11 rounded-xl px-5 text-xs font-semibold"
          >
            {isSubmitting ? "Salvando..." : isEditing ? "Salvar alterações" : "Registrar material"}
          </Button>
        </div>
      }
    >
      <form id="material-form" onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">Identificação</label>
          <input
            required
            value={material.name}
            onChange={(event) => setMaterial({ ...material, name: event.target.value })}
            placeholder="Ex: PLA Silk Gold"
            className="admin-input min-h-11 w-full"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Tipo</label>
            <input
              value={material.type}
              onChange={(event) => setMaterial({ ...material, type: event.target.value })}
              placeholder="PLA, PETG, TPU..."
              className="admin-input min-h-11 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Custo por kg (R$)</label>
            <NumInput
              min={0}
              step={0.01}
              value={material.pricePerKg}
              onChange={(value) => setMaterial({ ...material, pricePerKg: value })}
              className="admin-input min-h-11 w-full font-mono"
            />
          </div>
        </div>

        <p className="text-xs leading-relaxed text-white/55">
          O custo por kg entra diretamente no cálculo por grama deste filamento na calculadora.
        </p>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">Cor do display</label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={material.color}
              onChange={(event) => setMaterial({ ...material, color: event.target.value })}
              className="h-11 w-20 cursor-pointer overflow-hidden rounded-xl border border-white/15 bg-white/5"
            />
            <span className="font-mono text-xs text-white/70">{material.color}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {isEditing ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
              <span className="text-xs font-medium text-white/55">Saldo físico atual</span>
              <strong className="mt-1 block font-mono text-sm font-bold tabular-nums text-white">
                {Number(material.stockGrams ?? 0).toLocaleString("pt-BR")}g
              </strong>
              <span className="mt-0.5 block text-xs text-white/50">
                Altere pelo botão “Movimentar”.
              </span>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-white/80">Saldo inicial (g)</label>
              <NumInput
                min={0}
                value={material.stockGrams}
                onChange={(value) => setMaterial({ ...material, stockGrams: value })}
                className="admin-input min-h-11 w-full font-mono"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Estoque mínimo (g)</label>
            <NumInput
              min={0}
              value={material.minimumStockGrams}
              onChange={(value) => setMaterial({ ...material, minimumStockGrams: value })}
              className="admin-input min-h-11 w-full font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Marca</label>
            <input
              value={material.brand}
              onChange={(event) => setMaterial({ ...material, brand: event.target.value })}
              placeholder="Ex: Voolt3D, Esun"
              className="admin-input min-h-11 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Fornecedor</label>
            <input
              value={material.supplier}
              onChange={(event) => setMaterial({ ...material, supplier: event.target.value })}
              placeholder="Loja ou distribuidor"
              className="admin-input min-h-11 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Lote</label>
            <input
              value={material.batch}
              onChange={(event) => setMaterial({ ...material, batch: event.target.value })}
              placeholder="Código do lote"
              className="admin-input min-h-11 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Localização</label>
            <input
              value={material.location}
              onChange={(event) => setMaterial({ ...material, location: event.target.value })}
              placeholder="Prateleira / Drybox"
              className="admin-input min-h-11 w-full"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">Observações</label>
          <textarea
            rows={2}
            value={material.notes}
            onChange={(event) => setMaterial({ ...material, notes: event.target.value })}
            placeholder="Perfil de temperatura, secagem, etc."
            className="admin-input w-full"
          />
        </div>
      </form>
    </AdminModal>
  );
}
