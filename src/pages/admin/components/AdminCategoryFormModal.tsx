import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Upload, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import type { Category } from "../../../types/domain";
import type { CategoryDraft } from "../hooks/useCategoryAdmin";
import { AdminModal } from "./AdminModal";

interface AdminCategoryFormModalProps {
  isEditing: boolean;
  category: CategoryDraft;
  setCategory: Dispatch<SetStateAction<CategoryDraft>>;
  /** Categorias existentes, para escolher a categoria-mae. */
  categories: Category[];
  /** Categoria em edicao, excluida da lista de possiveis maes. */
  editingCategoryId: string | null;
  isUploadingImage: boolean;
  onUploadImage: (file: File | null) => void;
  onSubmit: (event: FormEvent) => void;
  onClose: () => void;
}

export function AdminCategoryFormModal({
  isEditing,
  category,
  setCategory,
  categories,
  editingCategoryId,
  isUploadingImage,
  onUploadImage,
  onSubmit,
  onClose,
}: AdminCategoryFormModalProps) {
  const title = isEditing
    ? "Editar categoria"
    : category.parentId
      ? "Nova subcategoria"
      : "Nova categoria";
  const description = isEditing
    ? "Nome, hierarquia e apresentação no catálogo."
    : category.parentId
      ? "Dentro da categoria principal selecionada."
      : "Categoria principal do catálogo.";

  return (
    <AdminModal
      onClose={onClose}
      size="md"
      eyebrow="Catálogo"
      title={title}
      description={description}
      closeLabel="Fechar formulário de categoria"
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
            form="category-form"
            disabled={isUploadingImage}
            className="min-h-11 rounded-xl px-5 text-xs font-semibold"
          >
            {isEditing
              ? "Salvar alterações"
              : category.parentId
                ? "Criar subcategoria"
                : "Criar categoria"}
          </Button>
        </div>
      }
    >
      <form id="category-form" onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">Nome da categoria</label>
          <input
            required
            value={category.name}
            onChange={(e) => setCategory((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="Ex: DECORAÇÃO"
            className="admin-input min-h-11 w-full uppercase"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">Descrição curta</label>
          <textarea
            rows={2}
            value={category.description}
            onChange={(e) => setCategory((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Ajude a identificar o tipo de produto desta categoria"
            className="admin-input w-full resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">Local da categoria</label>
          <select
            value={category.parentId}
            onChange={(e) => setCategory((prev) => ({ ...prev, parentId: e.target.value }))}
            className="admin-input min-h-11 w-full"
          >
            <option value="">Nenhuma — categoria principal</option>
            {categories
              .filter((c) => !c.parentId && c.id !== editingCategoryId && c.active !== false)
              .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  Dentro de {c.name}
                </option>
              ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-white/80">
            Imagem de capa (URL ou upload)
          </label>
          {category.image && (
            <div className="relative aspect-[21/9] overflow-hidden rounded-xl border border-white/10">
              <img src={category.image} alt="Preview" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setCategory((prev) => ({ ...prev, image: "" }))}
                aria-label="Remover imagem de capa"
                className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-lg bg-red-600 text-white shadow-lg transition hover:bg-red-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          <input
            type="url"
            value={category.image}
            onChange={(e) => setCategory((prev) => ({ ...prev, image: e.target.value }))}
            placeholder="https://..."
            className="admin-input min-h-11 w-full font-mono text-xs"
          />
          <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-2.5 transition hover:border-blue-400/40">
            <span className="text-xs font-medium text-white/65">Upload de imagem</span>
            <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-blue-400/30 bg-blue-500/15 px-3 text-xs font-semibold text-blue-200">
              <Upload className="h-3.5 w-3.5" />
              {isUploadingImage ? "Enviando..." : "Escolher arquivo"}
            </span>
            <input
              type="file"
              accept="image/*"
              disabled={isUploadingImage}
              onChange={(e) => {
                onUploadImage(e.target.files?.[0] || null);
                e.target.value = "";
              }}
              className="sr-only"
            />
          </label>
        </div>
      </form>
    </AdminModal>
  );
}
