import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Box,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Layers3,
  MapPin,
  Maximize2,
  MessageCircle,
  PackageCheck,
  Ruler,
  ShieldCheck,
  Truck,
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
import { filterProductsByCategory } from "../../lib/productCategory";
import { toast } from "sonner";
import type { Category, Product, ShowcaseItem } from "../../types/domain";

interface HeroSlide {
  id: string;
  image: string;
  title: string;
  category: string;
  href?: string;
}

const LOCAL_SHOWCASE_FALLBACK: HeroSlide[] = [
  {
    id: "local-figures",
    image: "/catalogo/action-figures-colecionaveis/action-figures-colecionaveis-01-640.webp",
    title: "Action Figures e Colecionáveis",
    category: "Colecionáveis",
    href: "/catalogo",
  },
  {
    id: "local-articulados",
    image: "/catalogo/articulados-fidgets/articulados-fidgets-01-640.webp",
    title: "Articulados e Fidgets",
    category: "Articulados",
    href: "/catalogo",
  },
  {
    id: "local-decoracao",
    image: "/catalogo/decoracao-iluminacao/decoracao-iluminacao-01-640.webp",
    title: "Decoração e Iluminação",
    category: "Decoração",
    href: "/catalogo",
  },
  {
    id: "local-games",
    image: "/catalogo/games/games-01-640.webp",
    title: "Suportes e Acessórios Gamer",
    category: "Games",
    href: "/catalogo",
  },
  {
    id: "local-utilidades",
    image: "/catalogo/utilidades-organizacao/utilidades-organizacao-01-640.webp",
    title: "Utilidades e Organização",
    category: "Utilidades",
    href: "/catalogo",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    icon: Layers3,
    title: "Escolha ou envie sua ideia",
    text: "Navegue pelo catálogo pronto ou mande foto, medida ou arquivo STL/OBJ pelo WhatsApp.",
  },
  {
    step: "02",
    icon: Clock3,
    title: "Produção sob medida",
    text: "Imprimimos na cor e acabamento escolhidos. Prazo médio de 2 a 5 dias úteis sob encomenda.",
  },
  {
    step: "03",
    icon: PackageCheck,
    title: "Retirada ou envio rastreado",
    text: "Combine retirada em Santa Maria do Pará ou receba em qualquer estado via Correios.",
  },
];

export default function Home() {
  const { addItem } = useCart();
  const [locationOpen, setLocationOpen] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedHeroImgs, setFailedHeroImgs] = useState<Record<string, boolean>>({});
  const [failedCatImgs, setFailedCatImgs] = useState<Record<string, boolean>>({});
  const catalogSectionRef = useRef<HTMLElement>(null);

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

  const heroSlides = useMemo<HeroSlide[]>(() => {
    const remote = showcase.slice(0, 8).map((item) => ({
      id: item.id,
      image: item.image,
      title: item.title || "Trabalho realizado",
      category: item.category || "Destaque",
      href: item.link || "/catalogo",
    }));
    return remote.length >= 2 ? remote : [...remote, ...LOCAL_SHOWCASE_FALLBACK].slice(0, 6);
  }, [showcase]);

  const safeSlideIndex = heroSlides.length > 0 ? activeSlideIndex % heroSlides.length : 0;
  const activeSlide = heroSlides[safeSlideIndex];

  const rootCategoryCards = useMemo(() => {
    const byOrder = (a: Category, b: Category) => (a.order ?? 999) - (b.order ?? 999);
    return categoriesData
      .filter((c) => !c.parentId)
      .sort(byOrder)
      .slice(0, 8)
      .map((category) => {
        const categoryProducts = filterProductsByCategory(categoriesData, products, category.id, {
          includeDescendants: true,
        });
        const cover = category.image || categoryProducts.find((p) => p.images?.[0])?.images?.[0];
        return {
          category,
          cover,
          count: categoryProducts.length,
          href: `/catalogo?categoria=${categorySlug(categoriesData, category.id)}`,
        };
      });
  }, [categoriesData, products]);

  const heroTouchXRef = useRef<number | null>(null);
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
        title="INOVA PRO 3D — Impressão 3D em Santa Maria do Pará"
        description="Peças prontas e projetos sob encomenda em impressão 3D em Santa Maria do Pará — PA. Prazo médio de 2 a 5 dias úteis e envio para todo o Brasil."
        path="/"
      />

      {/* ─── HERO (2 colunas desktop / empilhado mobile) ─────────────────── */}
      <section className="container-section pb-12 pt-8 sm:pb-16 sm:pt-12 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Coluna esquerda — Mensagem fixa, local e 3 CTAs */}
          <div className="lg:col-span-7">
            <button
              type="button"
              onClick={() => setLocationOpen(true)}
              className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface-card px-4 py-2 text-xs font-semibold text-secondary shadow-xs transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <MapPin className="h-4 w-4 shrink-0 text-primary" />
              <span>Santa Maria do Pará — PA · Ver localização</span>
            </button>

            <h1 className="font-display text-[clamp(2rem,1.4rem+2.5vw,3.35rem)] font-bold leading-[1.08] tracking-tight text-foreground">
              Impressão 3D em Santa Maria do Pará — peças prontas e projetos sob medida
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-secondary sm:text-lg">
              Compre peças prontas no catálogo ou envie sua ideia para orçamento. Produção própria
              com acabamento de precisão, prazo médio de 2 a 5 dias úteis sob encomenda e entrega
              para todo o Brasil.
            </p>

            {/* 3 CTAs hierarquizados */}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                to="/catalogo"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Ver catálogo e comprar
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={waLink("Olá INOVAPRO3D! Quero solicitar um orçamento de impressão 3D.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-card px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Solicitar orçamento
              </a>
              <a
                href={waLink("Olá INOVAPRO3D! Tenho uma dúvida sobre impressão 3D.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-secondary transition-colors hover:bg-surface-elevated hover:text-primary"
              >
                <MessageCircle className="h-4 w-4 text-buy" />
                Mandar mensagem
              </a>
            </div>

            {/* Fatos rápidos de confiança */}
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-border pt-6 text-xs font-medium text-dim">
              <span className="inline-flex items-center gap-1.5">
                <Ruler className="h-4 w-4 text-primary" />
                Precisão ±0,2 mm
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="h-4 w-4 text-primary" />2 a 5 dias úteis sob encomenda
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-buy" />
                Pix com desconto e cartão via Mercado Pago
              </span>
            </div>
          </div>

          {/* Coluna direita — Vitrine real com controles manuais e swipe */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-border bg-surface-card shadow-sm">
              <div
                className="relative aspect-[4/3] w-full touch-pan-y overflow-hidden bg-surface-elevated"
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
                    width={640}
                    height={480}
                    fetchPriority={safeSlideIndex === 0 ? "high" : "auto"}
                    loading={safeSlideIndex === 0 ? "eager" : "lazy"}
                    decoding="async"
                    onError={() =>
                      setFailedHeroImgs((prev) => ({ ...prev, [activeSlide.image]: true }))
                    }
                    onClick={() => setLightboxIndex(safeSlideIndex)}
                    className="h-full w-full cursor-zoom-in object-cover transition-transform duration-300 [@media(hover:hover)_and_(pointer:fine)]:hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-dim">
                    <Box className="h-10 w-10" />
                    <span className="text-xs font-medium">Sem imagem</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setLightboxIndex(safeSlideIndex)}
                  aria-label="Ampliar foto em destaque"
                  className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-slate-950/65 text-white backdrop-blur-xs transition-colors hover:bg-slate-950/85"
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
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-950/60 text-white backdrop-blur-xs transition-colors hover:bg-slate-950/85"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Próxima foto"
                      onClick={() => setActiveSlideIndex((curr) => (curr + 1) % heroSlides.length)}
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-950/60 text-white backdrop-blur-xs transition-colors hover:bg-slate-950/85"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>
                )}

                {heroSlides.length > 1 && (
                  <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-slate-950/70 px-2.5 py-1 font-mono text-xs font-semibold text-white backdrop-blur-xs sm:hidden">
                    {safeSlideIndex + 1} / {heroSlides.length}
                  </span>
                )}
              </div>

              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-primary">{activeSlide?.category}</p>
                    <p className="truncate font-display text-sm font-bold text-foreground">
                      {activeSlide?.title}
                    </p>
                  </div>
                  <Link
                    to={activeSlide?.href || "/catalogo"}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-surface-elevated px-3.5 text-xs font-semibold text-foreground transition-colors hover:text-primary"
                  >
                    Ver
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-0.5 no-scrollbar">
                  {heroSlides.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      aria-label={`Ver destaque ${idx + 1}: ${slide.title}`}
                      aria-pressed={idx === safeSlideIndex}
                      onClick={() => setActiveSlideIndex(idx)}
                      className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-colors ${
                        idx === safeSlideIndex
                          ? "border-primary"
                          : "border-transparent opacity-65 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={slide.image}
                        alt=""
                        width={64}
                        height={48}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── CATEGORIAS ────────────────────────────────────────────────── */}
      <Reveal>
        <section ref={catalogSectionRef} className="container-section py-10 sm:py-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Categorias
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Explore por estilo de peça
              </h2>
            </div>
            <Link
              to="/catalogo"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary-dark"
            >
              Ver todas
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {rootCategoryCards.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {rootCategoryCards.map(({ category, cover, count, href }) => (
                <Link
                  key={category.id}
                  to={href}
                  className="group overflow-hidden rounded-2xl border border-border bg-surface-card transition-colors hover:border-primary/40"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-surface-elevated">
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
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-dim">
                        <Box className="h-6 w-6" />
                        <span className="text-xs font-medium">Sem imagem</span>
                      </div>
                    )}
                  </div>
                  <div className="p-3.5">
                    <p className="truncate font-display text-sm font-bold text-foreground group-hover:text-primary">
                      {category.name}
                    </p>
                    <p className="mt-0.5 text-xs text-dim">
                      {count} {count === 1 ? "modelo" : "modelos"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {LOCAL_SHOWCASE_FALLBACK.map((cat) => (
                <Link
                  key={cat.id}
                  to="/catalogo"
                  className="group overflow-hidden rounded-2xl border border-border bg-surface-card transition-colors hover:border-primary/40"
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
                  <p className="truncate p-3 text-center text-xs font-semibold text-foreground">
                    {cat.category}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </Reveal>

      {/* ─── PRODUTOS EM DESTAQUE ──────────────────────────────────────── */}
      <Reveal delay={0.04}>
        <section className="container-section py-10 sm:py-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Catálogo pronto
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Peças disponíveis
              </h2>
            </div>
            <Link
              to="/catalogo"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary-dark"
            >
              Ver catálogo completo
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
            <div className="rounded-2xl border border-border bg-surface-card p-8 text-center">
              <p className="text-sm font-medium text-secondary">
                Explore todas as peças disponíveis diretamente no catálogo.
              </p>
              <Link
                to="/catalogo"
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark"
              >
                Abrir catálogo
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </section>
      </Reveal>

      {/* ─── COMO FUNCIONA (3 PASSOS) ──────────────────────────────────── */}
      <section className="container-section py-10 sm:py-14">
        <div className="rounded-3xl border border-border bg-surface-card p-6 sm:p-10">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Simples e direto
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Como funciona seu pedido
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div key={item.step} className="rounded-2xl border border-border bg-surface p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-dim">{item.step}</span>
                </div>
                <h3 className="font-display text-base font-bold text-foreground">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary">{item.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5 text-sm font-medium text-secondary">
              <Truck className="h-5 w-5 shrink-0 text-primary" />
              <span>
                Envio rastreado para todo o Brasil e retirada combinada em Santa Maria do Pará.
              </span>
            </div>
            <Link
              to="/conhecimento"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border-strong bg-surface-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
            >
              Tirar dúvidas
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Modal de localização */}
      <LocationModal open={locationOpen} onClose={() => setLocationOpen(false)} />

      {/* Lightbox acessível da vitrine */}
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
                  {lightboxIndex + 1} de {heroSlides.length}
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
