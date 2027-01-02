import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Box,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Maximize2,
  MessageCircle,
  X,
} from "lucide-react";
import { PageSEO } from "../../components/seo/PageSEO";
import { LocationModal } from "../../components/ui/LocationModal";
import { ProductCard } from "../../components/ui/ProductCard";
import { ProductCardSkeleton } from "../../components/ui/ProductCardSkeleton";
import { Reveal } from "../../components/ui/Reveal";
import { useCart } from "../../contexts/CartContext";
import { useFirestoreCollection } from "../../hooks/useFirestoreCollection";
import { categorySlug } from "../../lib/categoryTree";
import { waLink } from "../../lib/config";
import { formatBRL } from "../../lib/pricing";
import { filterProductsByCategory } from "../../lib/productCategory";
import { toast } from "sonner";
import type { Category, Product, ShowcaseItem } from "../../types/domain";

interface HeroSlide {
  id: string;
  image: string;
  title: string;
  category: string;
  href?: string;
  price?: number;
}

const LOCAL_SHOWCASE_FALLBACK: HeroSlide[] = [
  {
    id: "local-figures",
    image: "/catalogo/action-figures-colecionaveis/action-figures-colecionaveis-01-640.webp",
    title: "Colecionáveis",
    category: "Colecionáveis",
    href: "/catalogo",
  },
  {
    id: "local-articulados",
    image: "/catalogo/articulados-fidgets/articulados-fidgets-01-640.webp",
    title: "Articulados",
    category: "Articulados",
    href: "/catalogo",
  },
  {
    id: "local-decoracao",
    image: "/catalogo/decoracao-iluminacao/decoracao-iluminacao-01-640.webp",
    title: "Decoração",
    category: "Decoração",
    href: "/catalogo",
  },
  {
    id: "local-games",
    image: "/catalogo/games/games-01-640.webp",
    title: "Games",
    category: "Games",
    href: "/catalogo",
  },
  {
    id: "local-utilidades",
    image: "/catalogo/utilidades-organizacao/utilidades-organizacao-01-640.webp",
    title: "Utilidades",
    category: "Utilidades",
    href: "/catalogo",
  },
];

export default function Home() {
  const { addItem } = useCart();
  const [locationOpen, setLocationOpen] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedHeroImgs, setFailedHeroImgs] = useState<Record<string, boolean>>({});
  const [failedCatImgs, setFailedCatImgs] = useState<Record<string, boolean>>({});
  const heroTouchXRef = useRef<number | null>(null);

  const { data: showcase } = useFirestoreCollection<ShowcaseItem>("showcase", {
    enabled: true,
    silent: true,
    transform: (items) =>
      items
        .filter((item) => item.active !== false && Boolean(item.image))
        .sort((a, b) => {
          const timestamp = (value: unknown) =>
            typeof value === "object" && value && "seconds" in value
              ? Number((value as { seconds: number }).seconds)
              : 0;
          return (
            timestamp((b as ShowcaseItem & { createdAt?: unknown }).createdAt) -
            timestamp((a as ShowcaseItem & { createdAt?: unknown }).createdAt)
          );
        }),
  });

  const { data: products, loading: productsLoading } = useFirestoreCollection<Product>("products", {
    enabled: true,
    constraints: (fs) => [fs.where("active", "==", true)],
    transform: (items) =>
      items
        .filter((product) => product.active !== false)
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    silent: true,
  });

  const { data: categoriesData } = useFirestoreCollection<Category>("categories", {
    enabled: true,
    transform: (items) => items.filter((c) => c.active !== false),
    silent: true,
  });

  // Prioriza vitrine oficial; complementa com fotos reais de produtos antes de recorrer ao fallback local.
  const heroSlides = useMemo<HeroSlide[]>(() => {
    const remoteShowcase: HeroSlide[] = showcase.slice(0, 8).map((item) => ({
      id: item.id,
      image: item.image,
      title: item.title || "Destaque",
      category: item.category || "Destaque",
      href: item.link || "/catalogo",
    }));

    if (remoteShowcase.length >= 2) return remoteShowcase;

    const usedImages = new Set(remoteShowcase.map((slide) => slide.image));
    const productSlides: HeroSlide[] = products
      .filter((p) => p.images?.[0] && !usedImages.has(p.images[0]))
      .slice(0, 6 - remoteShowcase.length)
      .map((p) => ({
        id: `prod-${p.id}`,
        image: p.images[0],
        title: p.name,
        category: p.category || "Catálogo",
        href: `/produto/${p.id}`,
        price: p.basePrice > 0 ? p.basePrice : undefined,
      }));

    const combined = [...remoteShowcase, ...productSlides];
    return combined.length > 0 ? combined.slice(0, 6) : LOCAL_SHOWCASE_FALLBACK;
  }, [showcase, products]);

  const safeSlideIndex = heroSlides.length > 0 ? activeSlideIndex % heroSlides.length : 0;
  const activeSlide = heroSlides[safeSlideIndex];

  const rootCategoryCards = useMemo(() => {
    const byOrder = (a: Category, b: Category) => (a.order ?? 999) - (b.order ?? 999);
    return categoriesData
      .filter((c) => !c.parentId)
      .sort(byOrder)
      .slice(0, 6)
      .map((category) => {
        const categoryProducts = filterProductsByCategory(categoriesData, products, category.id, {
          includeDescendants: true,
        });
        const cover = category.image || categoryProducts.find((p) => p.images?.[0])?.images?.[0];
        return {
          category,
          cover,
          href: `/catalogo?categoria=${categorySlug(categoriesData, category.id)}`,
        };
      });
  }, [categoriesData, products]);

  const featuredProducts = useMemo(() => products.slice(0, 8), [products]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxIndex(null);
      if (event.key === "ArrowLeft") {
        setLightboxIndex((curr) =>
          curr === null ? null : (curr - 1 + heroSlides.length) % heroSlides.length,
        );
      }
      if (event.key === "ArrowRight") {
        setLightboxIndex((curr) => (curr === null ? null : (curr + 1) % heroSlides.length));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, heroSlides.length]);

  const handleAddToCart = (product: Product) => {
    addItem({
      id: product.id,
      name: product.name,
      price: product.basePrice,
      quantity: 1,
      image: product.images?.[0],
      type: "PRODUCT",
      productId: product.id,
    });
    toast.success(`${product.name} adicionado ao carrinho!`);
  };

  return (
    <div className="relative">
      <PageSEO
        title="INOVA PRO 3D | Impressão 3D em Santa Maria do Pará"
        description="Peças prontas e projetos sob medida em impressão 3D. Produção em Santa Maria do Pará, PA e envio para todo o Brasil."
        path="/"
      />

      {/* Hero compacto com destaque visual para a foto */}
      <section className="container-section pb-8 pt-5 sm:py-10 lg:py-12">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <button
              type="button"
              onClick={() => setLocationOpen(true)}
              className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-dim transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>Santa Maria do Pará, PA</span>
            </button>

            <h1 className="font-display text-[clamp(2rem,1.45rem+2.3vw,3.1rem)] font-bold leading-[1.06] tracking-tight text-foreground">
              Peças em 3D prontas e sob medida.
            </h1>

            <p className="mt-3.5 max-w-md text-base leading-relaxed text-secondary">
              Escolha no catálogo ou mande seu projeto no WhatsApp. Envio para todo o Brasil.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Link
                to="/catalogo"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Ver catálogo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={waLink("Olá INOVAPRO3D! Quero pedir um orçamento de impressão 3D.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-card px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Pedir orçamento
              </a>
            </div>

            <p className="mt-5 text-xs font-medium text-dim">
              Pix com desconto · Cartão · Envio rastreado
            </p>
          </div>

          <div className="lg:col-span-7">
            <div
              className="group relative aspect-[4/3] w-full touch-pan-y overflow-hidden rounded-2xl border border-border bg-surface-elevated sm:aspect-[16/10]"
              onTouchStart={(e) => {
                heroTouchXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = heroTouchXRef.current;
                const endX = e.changedTouches[0]?.clientX;
                heroTouchXRef.current = null;
                if (startX === null || endX === undefined || heroSlides.length <= 1) return;
                const delta = endX - startX;
                if (Math.abs(delta) > 44) {
                  setActiveSlideIndex((curr) =>
                    delta < 0
                      ? (curr + 1) % heroSlides.length
                      : (curr - 1 + heroSlides.length) % heroSlides.length,
                  );
                }
              }}
            >
              {activeSlide && !failedHeroImgs[activeSlide.image] ? (
                <img
                  src={activeSlide.image}
                  alt={activeSlide.title}
                  width={960}
                  height={600}
                  fetchPriority={safeSlideIndex === 0 ? "high" : "auto"}
                  loading={safeSlideIndex === 0 ? "eager" : "lazy"}
                  decoding="async"
                  onError={() =>
                    setFailedHeroImgs((prev) => ({ ...prev, [activeSlide.image]: true }))
                  }
                  onClick={() => setLightboxIndex(safeSlideIndex)}
                  className="h-full w-full cursor-zoom-in object-cover transition-transform duration-300 [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.02]"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-dim">
                  <Box className="h-10 w-10" />
                  <span className="text-xs font-medium">Sem imagem</span>
                </div>
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              <button
                type="button"
                onClick={() => setLightboxIndex(safeSlideIndex)}
                aria-label="Ampliar foto"
                className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl bg-black/50 text-white backdrop-blur-xs transition-colors hover:bg-black/70"
              >
                <Maximize2 className="h-4 w-4" />
              </button>

              {heroSlides.length > 1 && (
                <div className="pointer-events-none absolute inset-x-3 top-1/2 hidden -translate-y-1/2 items-center justify-between sm:flex">
                  <button
                    type="button"
                    aria-label="Foto anterior"
                    onClick={() =>
                      setActiveSlideIndex(
                        (curr) => (curr - 1 + heroSlides.length) % heroSlides.length,
                      )
                    }
                    className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs transition-all hover:bg-black/70 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Próxima foto"
                    onClick={() => setActiveSlideIndex((curr) => (curr + 1) % heroSlides.length)}
                    className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs transition-all hover:bg-black/70 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                <div className="min-w-0 text-white">
                  <p className="truncate font-display text-sm font-semibold sm:text-base">
                    {activeSlide?.title}
                  </p>
                  <div className="mt-0.5 flex items-center gap-2.5 text-xs text-white/85">
                    {activeSlide?.price !== undefined && (
                      <span className="font-mono font-semibold">
                        {formatBRL(activeSlide.price)}
                      </span>
                    )}
                    <Link
                      to={activeSlide?.href || "/catalogo"}
                      className="inline-flex min-h-8 items-center gap-1 font-semibold text-white underline-offset-4 hover:underline"
                    >
                      Ver
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                {heroSlides.length > 1 && (
                  <div className="flex shrink-0 items-center gap-1.5" aria-label="Selecionar foto">
                    {heroSlides.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        aria-label={`Ver foto ${idx + 1}: ${slide.title}`}
                        aria-pressed={idx === safeSlideIndex}
                        onClick={() => setActiveSlideIndex(idx)}
                        className={`h-2.5 rounded-full transition-all ${
                          idx === safeSlideIndex
                            ? "w-6 bg-white"
                            : "w-2.5 bg-white/45 hover:bg-white/75"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categorias compactas */}
      <Reveal>
        <section className="container-section py-6 sm:py-8">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Categorias
            </h2>
            <Link
              to="/catalogo"
              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-primary-dark sm:text-sm"
            >
              Ver todas
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {rootCategoryCards.length > 0 ? (
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-6">
              {rootCategoryCards.map(({ category, cover, href }) => (
                <Link
                  key={category.id}
                  to={href}
                  className="group w-28 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-card transition-colors hover:border-primary/40 sm:w-auto"
                >
                  <div className="aspect-square w-full overflow-hidden bg-surface-elevated">
                    {cover && !failedCatImgs[category.id] ? (
                      <img
                        src={cover}
                        alt={category.name}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedCatImgs((prev) => ({ ...prev, [category.id]: true }))
                        }
                        className="h-full w-full object-cover transition-transform duration-300 [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-dim">
                        <Box className="h-6 w-6" />
                      </div>
                    )}
                  </div>
                  <p className="truncate px-2.5 py-2 text-center text-xs font-semibold text-foreground group-hover:text-primary">
                    {category.name}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
              {LOCAL_SHOWCASE_FALLBACK.map((cat) => (
                <Link
                  key={cat.id}
                  to="/catalogo"
                  className="group w-28 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-card transition-colors hover:border-primary/40 sm:w-auto"
                >
                  <div className="aspect-square overflow-hidden bg-surface-elevated">
                    <img
                      src={cat.image}
                      alt={cat.category}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-105"
                    />
                  </div>
                  <p className="truncate px-2.5 py-2 text-center text-xs font-semibold text-foreground">
                    {cat.category}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </Reveal>

      {/* Produtos em destaque */}
      <Reveal delay={0.04}>
        <section className="container-section py-8 sm:py-10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Destaques
            </h2>
            <Link
              to="/catalogo"
              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-primary-dark sm:text-sm"
            >
              Ver catálogo
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {productsLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : featuredProducts.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} onAdd={handleAddToCart} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-border bg-surface-card p-6 sm:flex-row">
              <p className="text-sm font-medium text-secondary">
                Veja todas as peças disponíveis no catálogo.
              </p>
              <Link
                to="/catalogo"
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark"
              >
                Abrir catálogo
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </section>
      </Reveal>

      {/* Faixa enxuta de encomenda sob medida */}
      <section className="container-section py-6 sm:py-8">
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Quer imprimir uma peça sua?
            </h2>
            <p className="mt-1 text-sm text-secondary">
              Envie seu arquivo STL, foto ou medida pelo WhatsApp.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row sm:items-center">
            <a
              href={waLink("Olá INOVAPRO3D! Quero enviar um projeto para impressão 3D.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-buy px-5 text-sm font-semibold text-white transition-colors hover:bg-buy-dark"
            >
              <MessageCircle className="h-4 w-4" />
              Enviar no WhatsApp
            </a>
            <Link
              to="/conhecimento"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-strong bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
            >
              Dúvidas
            </Link>
          </div>
        </div>
      </section>

      <LocationModal open={locationOpen} onClose={() => setLocationOpen(false)} />

      {/* Lightbox acessível */}
      <AnimatePresence>
        {lightboxIndex !== null && heroSlides[lightboxIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={heroSlides[lightboxIndex].title}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-[140] flex flex-col bg-slate-950/92 p-4 backdrop-blur-sm sm:p-6"
          >
            <div className="flex items-center justify-between gap-4 pb-3 text-white">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold">
                  {heroSlides[lightboxIndex].title}
                </p>
                <p className="text-xs text-slate-300">
                  {lightboxIndex + 1} / {heroSlides.length}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar ampliação"
                onClick={() => setLightboxIndex(null)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              className="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center"
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => {
                heroTouchXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = heroTouchXRef.current;
                const endX = e.changedTouches[0]?.clientX;
                heroTouchXRef.current = null;
                if (startX === null || endX === undefined || heroSlides.length <= 1) return;
                const delta = endX - startX;
                if (Math.abs(delta) > 44) {
                  setLightboxIndex((curr) =>
                    curr === null
                      ? null
                      : delta < 0
                        ? (curr + 1) % heroSlides.length
                        : (curr - 1 + heroSlides.length) % heroSlides.length,
                  );
                }
              }}
            >
              <img
                src={heroSlides[lightboxIndex].image}
                alt={heroSlides[lightboxIndex].title}
                className="max-h-full max-w-full rounded-2xl object-contain"
              />
              {heroSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Foto anterior"
                    onClick={() =>
                      setLightboxIndex((curr) =>
                        curr === null ? null : (curr - 1 + heroSlides.length) % heroSlides.length,
                      )
                    }
                    className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-slate-950/75 text-white hover:bg-slate-950"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Próxima foto"
                    onClick={() =>
                      setLightboxIndex((curr) =>
                        curr === null ? null : (curr + 1) % heroSlides.length,
                      )
                    }
                    className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-slate-950/75 text-white hover:bg-slate-950"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
