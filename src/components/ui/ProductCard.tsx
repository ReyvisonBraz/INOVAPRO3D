import { useState, useEffect, memo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Box, Images, ShoppingBag } from "lucide-react";
import type { Product } from "../../types/domain";
import { cn } from "../../lib/utils";
import { formatBRL as brl } from "../../lib/pricing";

export const ProductCard = memo(function ProductCard({
  product,
  onAdd,
  className,
}: {
  product: Product;
  onAdd?: (p: Product) => void;
  className?: string;
}) {
  const images = product.images?.filter(Boolean) ?? [];
  const hasMultiple = images.length > 1;
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const validImages = images.filter((src) => !failedSrcs[src]);
  const [imgIdx, setImgIdx] = useState(0);
  const [hovered, setHovered] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const safeIdx = validImages.length > 0 ? imgIdx % validImages.length : 0;
  const currentImg = validImages[safeIdx];

  const lowStock = typeof product.stock === "number" && product.stock > 0 && product.stock <= 3;
  const outOfStock = product.stock === 0;

  const openProduct = () =>
    navigate(`/produto/${product.id}`, {
      state: {
        from: `${location.pathname}${location.search}${location.hash}`,
        fromKey: location.key,
      },
    });

  useEffect(() => {
    if (!hovered || validImages.length <= 1) return;
    const timer = window.setInterval(() => {
      setImgIdx((i) => (i + 1) % validImages.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [hovered, validImages.length]);

  return (
    <article
      className={cn(
        "group/card relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface-card shadow-xs transition-colors hover:border-primary/45 cursor-pointer",
        className,
      )}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        setImgIdx(0);
      }}
      onClick={openProduct}
    >
      {/* Imagem */}
      <div className="relative aspect-square overflow-hidden bg-surface-elevated">
        {currentImg ? (
          <img
            src={currentImg}
            alt={product.name}
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrcs((prev) => ({ ...prev, [currentImg]: true }))}
            className="h-full w-full object-cover transition-transform duration-300 group-hover/card:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-dim">
            <Box className="h-8 w-8" />
            <span className="text-xs font-medium">Sem imagem</span>
          </div>
        )}

        {/* Badge de estoque / encomenda — topo esquerdo (nunca colide com contagem de fotos) */}
        {outOfStock ? (
          <span className="absolute left-2.5 top-2.5 rounded-lg border border-amber-500/30 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900 shadow-xs dark:bg-slate-900/90 dark:text-amber-300">
            Sob encomenda
          </span>
        ) : lowStock ? (
          <span className="absolute left-2.5 top-2.5 rounded-lg bg-amber-600 px-2 py-1 text-xs font-semibold text-white shadow-xs">
            {product.stock === 1 ? "Última unidade" : `Últimas ${product.stock}`}
          </span>
        ) : null}

        {/* Badge de múltiplas fotos — topo direito */}
        {hasMultiple && validImages.length > 1 && (
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-lg bg-slate-950/70 px-2 py-1 text-xs font-semibold text-white backdrop-blur-xs">
            <Images className="h-3 w-3" />
            <span>{validImages.length}</span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col p-3.5">
        {product.category && (
          <p className="mb-1 truncate text-xs font-medium text-dim">{product.category}</p>
        )}
        <h3 className="mb-3 min-h-[2.5rem] line-clamp-2 font-display text-sm font-semibold leading-snug text-foreground">
          {product.name}
        </h3>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-dim">
              {product.basePrice > 0 ? (outOfStock ? "Referência" : "Preço") : "Consulte"}
            </p>
            <p className="font-mono text-base font-bold leading-tight text-foreground">
              {product.basePrice > 0 ? brl(product.basePrice) : "Sob consulta"}
            </p>
          </div>
          {onAdd && !outOfStock && product.basePrice > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAdd(product);
              }}
              aria-label={`Adicionar ${product.name} ao carrinho`}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white transition-colors hover:bg-primary-dark active:scale-[0.98]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Adicionar</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
});

export default ProductCard;
