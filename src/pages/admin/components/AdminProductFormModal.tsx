import type { Dispatch, FormEvent, SetStateAction } from "react";
import { ArrowDown, ArrowUp, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/Button";
import { cn } from "../../../lib/utils";
import {
  formatCatalogDescription,
  formatCatalogTitle,
  NumInput,
  translateToBR,
} from "../../../lib/adminHelpers";
import { categoryPathLabel } from "../../../lib/categoryTree";
import type { Category } from "../../../types/domain";
import type { ProductDraft } from "../hooks/useProductAdmin";
import { AdminModal } from "./AdminModal";

interface AdminProductFormModalProps {
  isEditing: boolean;
  product: ProductDraft;
  setProduct: Dispatch<SetStateAction<ProductDraft>>;
  /** Documentos de categoria, em ordem de exibicao. O produto grava o id. */
  allCategories: Category[];
  /** Cria a categoria e devolve o doc, ou null se o nome ja existir. */
  onCreateCategory: (name: string) => Promise<Category | null>;
  importUrl: string;
  setImportUrl: (url: string) => void;
  isImportingMetadata: boolean;
  onImportMetadata: () => void;
  isUploadingImage: boolean;
  onUploadImage: (file: File | null) => void;
  imageUrlDraft: string;
  setImageUrlDraft: (url: string) => void;
  isImportingImage: boolean;
  onImportImageUrl: (url: string, addFn: (u: string) => void) => void;
  translatingField: "name" | "description" | null;
  setTranslatingField: (field: "name" | "description" | null) => void;
  onSubmit: (event: FormEvent) => void;
  onClose: () => void;
}

export function AdminProductFormModal({
  isEditing,
  product,
  setProduct,
  allCategories,
  onCreateCategory,
  importUrl,
  setImportUrl,
  isImportingMetadata,
  onImportMetadata,
  isUploadingImage,
  onUploadImage,
  imageUrlDraft,
  setImageUrlDraft,
  isImportingImage,
  onImportImageUrl,
  translatingField,
  setTranslatingField,
  onSubmit,
  onClose,
}: AdminProductFormModalProps) {
  const filledImages = product.images.filter(Boolean);

  return (
    <AdminModal
      onClose={onClose}
      size="xl"
      eyebrow={isEditing ? "Ajuste de catálogo" : "Registro de manufatura"}
      title={isEditing ? "Editar produto" : "Cadastrar item"}
      closeLabel="Fechar formulário de produto"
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
            form="product-form"
            disabled={isUploadingImage || isImportingImage}
            className="min-h-11 rounded-xl px-6 text-xs font-semibold"
          >
            {isEditing ? "Salvar alterações" : "Cadastrar produto"}
          </Button>
        </div>
      }
    >
      <form id="product-form" onSubmit={onSubmit} className="space-y-5">
        {/* Source URL import */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-white/75">
            Importar metadados (opcional)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              placeholder="Cole um link público do modelo, ex: MakerWorld/Bambu Lab"
              className="admin-input min-h-11 min-w-0 flex-1 font-mono text-xs"
            />
            <Button
              type="button"
              onClick={onImportMetadata}
              disabled={isImportingMetadata}
              className="min-h-11 shrink-0 rounded-xl px-5 text-xs font-semibold"
            >
              {isImportingMetadata ? "Importando..." : "Importar"}
            </Button>
          </div>
          {product.sourceUrl && (
            <p className="break-all font-mono text-xs text-white/55">Origem: {product.sourceUrl}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-white/80">Nome do item</label>
              <button
                type="button"
                disabled={!product.name || translatingField === "name"}
                onClick={async () => {
                  setTranslatingField("name");
                  try {
                    const t = await translateToBR(product.name);
                    setProduct((p) => ({ ...p, name: formatCatalogTitle(t) }));
                  } catch {
                    toast.error("Falha na tradução.");
                  } finally {
                    setTranslatingField(null);
                  }
                }}
                className="shrink-0 text-xs font-semibold text-blue-300 transition hover:text-blue-200 disabled:opacity-40"
              >
                {translatingField === "name" ? "Traduzindo..." : "Traduzir PT"}
              </button>
            </div>
            <input
              required
              value={product.name}
              onChange={(e) => setProduct({ ...product, name: e.target.value })}
              placeholder="Ex: Luminária Cyberpunk"
              className="admin-input min-h-11 w-full"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">
              Status & disponibilidade
            </label>
            <div className="flex min-h-11 items-center gap-3 rounded-xl border border-white/12 bg-black/30 px-3">
              <button
                type="button"
                onClick={() => setProduct({ ...product, active: !product.active })}
                className={cn(
                  "min-h-8 rounded-lg px-3 text-xs font-semibold transition",
                  product.active
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-red-500/15 text-red-300",
                )}
              >
                {product.active ? "Ativo" : "Inativo"}
              </button>
              <div className="h-5 w-px bg-white/12" />
              <div className="flex flex-1 items-center gap-2">
                <label className="text-xs font-medium text-white/60">Estoque:</label>
                <NumInput
                  min={0}
                  value={product.stock || 0}
                  onChange={(v) => setProduct({ ...product, stock: Math.round(v) })}
                  className="w-16 bg-transparent font-mono text-xs font-bold text-white outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Preço base (R$)</label>
            <NumInput
              min={0}
              step={0.01}
              value={product.basePrice}
              onChange={(v) => setProduct({ ...product, basePrice: v })}
              className="admin-input min-h-11 w-full font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Setor / Categoria</label>
            <select
              value={product.categoryId}
              required
              onChange={(e) => {
                const chosen = allCategories.find((c) => c.id === e.target.value);
                setProduct({
                  ...product,
                  categoryId: chosen?.id ?? "",
                  category: chosen?.name ?? "",
                });
              }}
              className="admin-input min-h-11 w-full"
            >
              <option value="">— selecione a categoria —</option>
              {allCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {categoryPathLabel(allCategories, cat.id)}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="+ Nova categoria principal (Enter para criar)"
              className="admin-input min-h-10 w-full text-xs"
              onKeyDown={async (e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const input = e.target as HTMLInputElement;
                const created = await onCreateCategory(input.value);
                if (!created) return;
                setProduct((p) => ({ ...p, categoryId: created.id, category: created.name }));
                input.value = "";
              }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">
            Material de produção (interno)
          </label>
          <select
            value={product.productionMaterial ?? "PLA"}
            onChange={(e) =>
              setProduct({
                ...product,
                productionMaterial: e.target.value as "PLA" | "SILK" | "PETG",
              })
            }
            className="admin-input min-h-11 w-full"
          >
            <option value="PLA">PLA</option>
            <option value="SILK">SILK</option>
            <option value="PETG">PETG</option>
          </select>
          <p className="text-xs text-white/50">Usado pela produção e oculto para o cliente.</p>
        </div>

        {/* Images */}
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-white/80">Fotos do produto</label>
          <label className="flex min-h-14 cursor-pointer flex-col gap-3 rounded-xl border border-dashed border-white/15 bg-white/[0.03] p-4 transition hover:border-blue-400/40 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <span className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                <Upload className="h-4 w-4" />
                Enviar imagem manual
              </span>
              <p className="mt-0.5 text-xs text-white/55">JPG, PNG ou WebP.</p>
            </div>
            <span className="inline-flex min-h-10 items-center justify-center rounded-xl border border-blue-400/30 bg-blue-500/15 px-4 text-xs font-semibold text-blue-200">
              {isUploadingImage ? "Enviando..." : "Escolher arquivo"}
            </span>
            <input
              type="file"
              accept="image/*"
              disabled={isUploadingImage}
              onChange={(e) => {
                void onUploadImage(e.target.files?.[0] || null);
                e.target.value = "";
              }}
              className="sr-only"
            />
          </label>

          {filledImages.length > 0 && (
            <div className="space-y-2">
              {filledImages.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2"
                >
                  <img
                    src={url}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-lg border border-white/10 bg-black/20 object-cover"
                    loading="lazy"
                  />
                  <span className="w-11 shrink-0 text-center text-xs font-semibold text-white/70">
                    {idx === 0 ? "Capa" : `#${idx + 1}`}
                  </span>
                  <span className="hidden min-w-0 flex-1 truncate font-mono text-xs text-white/50 sm:block">
                    {url}
                  </span>
                  <div className="ml-auto flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      title="Mover para cima"
                      aria-label="Mover imagem para cima"
                      disabled={idx === 0}
                      onClick={() => {
                        const imgs = [...filledImages];
                        [imgs[idx - 1], imgs[idx]] = [imgs[idx], imgs[idx - 1]];
                        setProduct((p) => ({ ...p, images: imgs }));
                      }}
                      className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-white/70 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Mover para baixo"
                      aria-label="Mover imagem para baixo"
                      disabled={idx === filledImages.length - 1}
                      onClick={() => {
                        const imgs = [...filledImages];
                        [imgs[idx], imgs[idx + 1]] = [imgs[idx + 1], imgs[idx]];
                        setProduct((p) => ({ ...p, images: imgs }));
                      }}
                      className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-white/70 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Remover imagem"
                      aria-label="Remover imagem"
                      onClick={() => {
                        const imgs = filledImages.filter((_, i) => i !== idx);
                        setProduct((p) => ({
                          ...p,
                          images: imgs.length > 0 ? imgs : [""],
                        }));
                      }}
                      className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-white/70 transition hover:bg-red-500/15 hover:text-red-300"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              placeholder="Cole uma URL de imagem (Bambu Lab, etc.)..."
              value={imageUrlDraft}
              onChange={(e) => setImageUrlDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onImportImageUrl(imageUrlDraft, (u) =>
                    setProduct((p) => ({
                      ...p,
                      images: [...p.images.filter(Boolean), u],
                    })),
                  );
                }
              }}
              className="admin-input min-h-11 flex-1 font-mono text-xs"
            />
            <button
              type="button"
              disabled={isImportingImage}
              onClick={() =>
                onImportImageUrl(imageUrlDraft, (u) =>
                  setProduct((p) => ({
                    ...p,
                    images: [...p.images.filter(Boolean), u],
                  })),
                )
              }
              className="min-h-11 shrink-0 rounded-xl border border-blue-400/30 bg-blue-500/15 px-4 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/25 disabled:opacity-40"
            >
              {isImportingImage ? "Importando..." : "Importar URL"}
            </button>
          </div>
        </div>

        {/* Model URLs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">
              Link do STL / Modelo 3D
            </label>
            <input
              value={product.modelUrl || ""}
              onChange={(e) => setProduct({ ...product, modelUrl: e.target.value })}
              placeholder="Ex: /cube.stl ou link HTTPS"
              className="admin-input min-h-11 w-full font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">
              Origem / Download (interno)
            </label>
            <input
              value={product.sourceUrl || ""}
              onChange={(e) => setProduct({ ...product, sourceUrl: e.target.value })}
              placeholder="Link da página do modelo ou download"
              className="admin-input min-h-11 w-full font-mono text-xs"
            />
          </div>
        </div>

        {/* Dimensions */}
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-white/80">
              Dimensões base do modelo (mm)
            </label>
            <button
              type="button"
              onClick={() => setProduct({ ...product, hideDimensions: !product.hideDimensions })}
              className={cn(
                "min-h-9 rounded-lg border px-3 text-xs font-semibold transition",
                product.hideDimensions
                  ? "border-amber-400/35 bg-amber-500/12 text-amber-300"
                  : "border-white/12 bg-white/[0.04] text-white/70 hover:text-white",
              )}
              title="Mostrar ou ocultar as medidas na página pública do produto"
            >
              {product.hideDimensions ? "Medidas ocultas" : "Medidas visíveis"}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                { key: "x", label: "Largura (X)", fallback: 120 },
                { key: "y", label: "Compr. (Y)", fallback: 120 },
                { key: "z", label: "Altura (Z)", fallback: 150 },
              ] as const
            ).map((axis) => (
              <div key={axis.key} className="space-y-1.5">
                <label className="block text-xs text-white/60">{axis.label}</label>
                <NumInput
                  min={0}
                  value={product.baseDimensions?.[axis.key] || axis.fallback}
                  onChange={(v) =>
                    setProduct({
                      ...product,
                      baseDimensions: {
                        ...(product.baseDimensions || { x: 120, y: 120, z: 150 }),
                        [axis.key]: Math.round(v),
                      },
                    })
                  }
                  className="admin-input min-h-11 w-full text-center font-mono text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Technical specs */}
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <label className="block text-xs text-white/65">Resolução</label>
            <input
              value={product.technical.resolution}
              onChange={(e) =>
                setProduct({
                  ...product,
                  technical: { ...product.technical, resolution: e.target.value },
                })
              }
              className="admin-input min-h-11 w-full text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs text-white/65">Infill (%)</label>
            <NumInput
              min={0}
              max={100}
              value={product.technical.infill}
              onChange={(v) =>
                setProduct({
                  ...product,
                  technical: { ...product.technical, infill: Math.round(v) },
                })
              }
              className="admin-input min-h-11 w-full font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs text-white/65">Tempo</label>
            <input
              value={product.technical.printTime}
              onChange={(e) =>
                setProduct({
                  ...product,
                  technical: { ...product.technical, printTime: e.target.value },
                })
              }
              placeholder="4h 30m"
              className="admin-input min-h-11 w-full text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs text-white/65">Peso base (g)</label>
            <NumInput
              min={0}
              value={product.technical.weight || 80}
              onChange={(v) =>
                setProduct({
                  ...product,
                  technical: { ...product.technical, weight: Math.round(v) },
                })
              }
              className="admin-input min-h-11 w-full font-mono text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-white/80">
              Descrição técnica / marketing
            </label>
            <button
              type="button"
              disabled={!product.description || translatingField === "description"}
              onClick={async () => {
                setTranslatingField("description");
                try {
                  const t = await translateToBR(product.description);
                  setProduct((p) => ({
                    ...p,
                    description: formatCatalogDescription(t),
                  }));
                } catch {
                  toast.error("Falha na tradução.");
                } finally {
                  setTranslatingField(null);
                }
              }}
              className="shrink-0 text-xs font-semibold text-blue-300 transition hover:text-blue-200 disabled:opacity-40"
            >
              {translatingField === "description" ? "Traduzindo..." : "Traduzir PT"}
            </button>
          </div>
          <textarea
            rows={3}
            value={product.description}
            onChange={(e) => setProduct({ ...product, description: e.target.value })}
            className="admin-input w-full resize-none"
          />
        </div>
      </form>
    </AdminModal>
  );
}
