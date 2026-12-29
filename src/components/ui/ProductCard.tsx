import { useState, useEffect, useRef, memo } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Box, Check, Images, ShoppingBag } from "lucide-react";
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
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const safeIdx = validImages.length > 0 ? imgIdx % validImages.length : 0;
  const currentImg = validImages[safeIdx];

  const lowStock = typeof product.stock === "number" && product.stock > 0 && product.stock <= 3;
  const outOfStock = product.stock === 0;
  const productUrl = `/produto/${product.id}`;
  const linkState = {
    from: `${location.pathname}${location.search}${location.hash}`,
    fromKey: location.key,
  };

  const openProduct = () => navigate(productUrl, { state: linkState });

  useEffect(() => {
    if (!hovered || validImages.length <= 1) return;
    const timer = window.setInterval(() => {
      setImgIdx((i) => (i + 1) % validImages.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [hovered, validImages.length]);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) window.clearTimeout(addedTimerRef.current);
    };
  }, []);

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!onAdd) return;
    onAdd(product);
    setJustAdded(true);
    if (addedTimerRef.current !== null) window.clearTimeout(addedTimerRef.current);
    addedTimerRef.current = window.setTimeout(() => setJustAdded(false), 950);
  };

  return (
    <article
      className={cn(
        "group/card relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-border bg-surface-card shadow-xs transition-colors hover:border-primary/45",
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
            className="h-full w-full object-cover transition-transform duration-300 [@media(hover:hover)_and_(pointer:fine)]:group-hover/card:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-dim">
            <Box className="h-8 w-8" />
            <span className="text-xs font-medium">Sem imagem</span>
          </div>
        )}

        {/* Badge de estoque / encomenda — topo esquerdo */}
        {outOfStock ? (
          <span className="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-lg border border-amber-500/30 bg-amber-50/95 px-2 py-1 text-[11px] font-semibold text-amber-900 shadow-xs sm:left-2.5 sm:top-2.5 sm:text-xs dark:bg-slate-900/90 dark:text-amber-300">
            Sob encomenda
          </span>
        ) : lowStock ? (
          <span className="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-lg bg-amber-600 px-2 py-1 text-[11px] font-semibold text-white shadow-xs sm:left-2.5 sm:top-2.5 sm:text-xs">
            {product.stock === 1 ? "Última un." : `Últimas ${product.stock}`}
          </span>
        ) : null}

        {/* Contador de fotos no canto inferior direito para nunca colidir em 360px */}
        {hasMultiple && validImages.length > 1 && (
          <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded-lg bg-slate-950/75 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
            <Images className="h-3 w-3" />
            <span>{validImages.length}</span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        {product.category && (
          <p className="mb-1 truncate text-[11px] font-medium text-dim sm:text-xs">
            {product.category}
          </p>
        )}
        <h3 className="mb-3 min-h-[2.5rem] line-clamp-2 font-display text-sm font-semibold leading-snug text-foreground">
          <Link
            to={productUrl}
            state={linkState}
            onClick={(e) => e.stopPropagation()}
            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:underline"
          >
            {product.name}
          </Link>
        </h3>

        <div className="mt-auto flex flex-col items-stretch gap-2.5 border-t border-border/70 pt-2.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-dim sm:text-xs">
              {product.basePrice > 0 ? (outOfStock ? "Referência" : "Preço") : "Consulte"}
            </p>
            <p className="truncate font-mono text-base font-bold leading-tight text-foreground">
              {product.basePrice > 0 ? brl(product.basePrice) : "Sob consulta"}
            </p>
          </div>

          {onAdd && !outOfStock && product.basePrice > 0 ? (
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleAdd}
              aria-label={`Adicionar ${product.name} ao carrinho`}
              className={cn(
                "relative z-10 inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white transition-colors sm:w-auto",
                justAdded ? "bg-buy hover:bg-buy-dark" : "bg-primary hover:bg-primary-dark",
              )}
            >
              {justAdded ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
              <span>{justAdded ? "Adicionado" : "Adicionar"}</span>
            </motion.button>
          ) : (
            <Link
              to={productUrl}
              state={linkState}
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-xl border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated sm:w-auto"
            >
              {outOfStock ? "Ver opções" : "Ver detalhes"}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
});

export default ProductCard;
