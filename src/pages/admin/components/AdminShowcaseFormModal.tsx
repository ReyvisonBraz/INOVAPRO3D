import type { Dispatch, FormEventHandler, SetStateAction } from "react";
import { Button } from "../../../components/ui/Button";
import { cn } from "../../../lib/utils";
import type { ShowcaseDraft } from "../../../services/showcase";
import { AdminModal } from "./AdminModal";

interface AdminShowcaseFormModalProps {
  isEditing: boolean;
  showcase: ShowcaseDraft;
  setShowcase: Dispatch<SetStateAction<ShowcaseDraft>>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
}

export function AdminShowcaseFormModal({
  isEditing,
  showcase,
  setShowcase,
  onSubmit,
  onClose,
}: AdminShowcaseFormModalProps) {
  const isActive = showcase.active !== false;

  return (
    <AdminModal
      onClose={onClose}
      size="md"
      eyebrow="Vitrine do catálogo"
      title={isEditing ? "Editar destaque" : "Novo destaque"}
      closeLabel="Fechar formulário da vitrine"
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
            form="showcase-form"
            className="min-h-11 rounded-xl px-5 text-xs font-semibold"
          >
            {isEditing ? "Salvar alterações" : "Publicar destaque"}
          </Button>
        </div>
      }
    >
      <form id="showcase-form" onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">Título do banner</label>
          <input
            required
            value={showcase.title}
            onChange={(event) => setShowcase({ ...showcase, title: event.target.value })}
            placeholder="Ex: Coleção Action Figures"
            className="admin-input min-h-11 w-full"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">Subtítulo / tagline</label>
          <input
            value={showcase.subtitle}
            onChange={(event) => setShowcase({ ...showcase, subtitle: event.target.value })}
            placeholder="Destaque curto abaixo do título"
            className="admin-input min-h-11 w-full"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">URL da imagem</label>
          <input
            required
            value={showcase.image}
            onChange={(event) => setShowcase({ ...showcase, image: event.target.value })}
            placeholder="https://..."
            className="admin-input min-h-11 w-full font-mono text-xs"
          />
          {showcase.image.trim() && (
            <div className="mt-2 aspect-[21/9] overflow-hidden rounded-xl border border-white/10 bg-black/30">
              <img
                src={showcase.image}
                alt={showcase.title || "Prévia do banner"}
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">
            Link de destino (opcional)
          </label>
          <input
            value={showcase.link}
            onChange={(event) => setShowcase({ ...showcase, link: event.target.value })}
            placeholder="Ex: /catalogo ou /produto/id-do-produto"
            className="admin-input min-h-11 w-full font-mono text-xs"
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <div>
            <p className="text-xs font-semibold text-white">Exibir na vitrine</p>
            <p className="text-xs text-white/55">
              Desative para ocultar temporariamente sem excluir.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowcase({ ...showcase, active: !isActive })}
            className={cn(
              "min-h-10 shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition",
              isActive
                ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                : "border-white/15 bg-white/[0.04] text-white/60",
            )}
          >
            {isActive ? "Ativo" : "Oculto"}
          </button>
        </div>
      </form>
    </AdminModal>
  );
}
