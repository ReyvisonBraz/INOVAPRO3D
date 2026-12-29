import { useEffect, useState, useRef, lazy, Suspense, useMemo } from "react";
import { PageSEO } from "../../components/seo/PageSEO";
import { useNavigate, useParams, useLocation, Link } from "react-router-dom";
import { doc, getDoc, collection, getDocs, query, where, limit } from "firebase/firestore";
import { categoryNameToSlug } from "../../lib/categoryTree";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Weight,
  ShoppingCart,
  CheckCircle2,
  Box,
  X,
  Share2,
  Copy,
  Check,
  Zap,
  CreditCard,
  QrCode,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Clock3,
  MessageCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { db } from "../../services/firebase";
import { DEFAULT_PRICING_SETTINGS, formatBRL } from "../../lib/pricing";
import { trackAddToCart } from "../../lib/analytics";
import { ProductReviews } from "../../components/product/ProductReviews";
import { MaterialColorSelector } from "../../components/product/MaterialColorSelector";
import {
  FILAMENT_COLORS,
  FILAMENT_FINISHES,
  type FilamentColorOption,
  type FilamentFinish,
} from "../../lib/filamentCatalog";
import { ErrorBoundary } from "../../components/layout/ErrorBoundary";
import { Button } from "../../components/ui/Button";
import { ResponsiveSheet } from "../../components/ui/ResponsiveSheet";
import { useCart } from "../../contexts/CartContext";
import { toast } from "sonner";
import type { Product } from "../../types/domain";
import { waLink } from "../../lib/config";

const STLViewer = lazy(() =>
  import("../../components/ui/STLViewer").then((m) => ({ default: m.STLViewer })),
);

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { addItem } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  // Armazena a aba selecionada por productId para sempre abrir na foto 0 sem setState em useEffect.
  const [selectedMedia, setSelectedMedia] = useState<{
    productId?: string;
    tab: "3d" | number;
  }>({ tab: 0 });
  const [selectedFinish, setSelectedFinish] = useState<FilamentFinish>(FILAMENT_FINISHES[1]);
  const [selectedColor, setSelectedColor] = useState<FilamentColorOption>(FILAMENT_COLORS[3]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [showAddedModal, setShowAddedModal] = useState(false);
  const addToCartRef = useRef<HTMLButtonElement>(null);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [imageZoomOpen, setImageZoomOpen] = useState(false);
  const [imageZoom, setImageZoom] = useState(1);
  const shareRef = useRef<HTMLDivElement>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [pricing, setPricing] = useState({
    pixDiscountPct: DEFAULT_PRICING_SETTINGS.pixDiscountPct,
    maxInstallments: DEFAULT_PRICING_SETTINGS.maxInstallments,
  });

  useEffect(() => {
    getDoc(doc(db, "settings", "storefront"))
      .then((snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setPricing({
          pixDiscountPct: Number.isFinite(data.pixDiscountPct)
            ? data.pixDiscountPct
            : DEFAULT_PRICING_SETTINGS.pixDiscountPct,
          maxInstallments: Number.isFinite(data.maxInstallments)
            ? data.maxInstallments
            : DEFAULT_PRICING_SETTINGS.maxInstallments,
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!showShareMenu) return;
    const handler = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShowShareMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showShareMenu]);

  const productImages = useMemo(() => (product?.images ?? []).filter(Boolean), [product?.images]);
  const hasModelUrl = product?.modelUrl;

  // Abre na primeira foto real sempre que houver imagens (evita baixar vendor-3d de 978 kB sem clique).
  const activeMediaTab: "3d" | number = useMemo(() => {
    if (selectedMedia.productId === product?.id) {
      if (selectedMedia.tab === "3d" && hasModelUrl) return "3d";
      if (typeof selectedMedia.tab === "number" && selectedMedia.tab < productImages.length) {
        return selectedMedia.tab;
      }
    }
    if (productImages.length > 0) return 0;
    return hasModelUrl ? "3d" : 0;
  }, [selectedMedia, product?.id, productImages.length, hasModelUrl]);

  const setActiveMediaTab = (next: "3d" | number) => {
    setSelectedMedia({ productId: product?.id, tab: next });
  };

  useEffect(() => {
    if (!imageZoomOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setImageZoomOpen(false);
      if (event.key === "ArrowLeft" && typeof activeMediaTab === "number") {
        setSelectedMedia({ productId: product?.id, tab: Math.max(0, activeMediaTab - 1) });
      }
      if (event.key === "ArrowRight" && typeof activeMediaTab === "number") {
        setSelectedMedia({
          productId: product?.id,
          tab: Math.min(Math.max(0, productImages.length - 1), activeMediaTab + 1),
        });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [imageZoomOpen, activeMediaTab, productImages.length, product?.id]);

  const handleShare = async () => {
    const url = window.location.href;
    const title = product?.name ?? "Produto INOVAPRO3D";
    const text = `Olha esse produto da INOVAPRO3D: ${title}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch {
        /* cancelado */
      }
    } else {
      setShowShareMenu((v) => !v);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  };

  useEffect(() => {
    const el = addToCartRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product]);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      if (!id) return;
      setLoading(true);
      try {
        const prodSnap = await getDoc(doc(db, "products", id));
        if (!active) return;
        if (prodSnap.exists()) {
          const prod = { id: prodSnap.id, ...prodSnap.data() } as Product;
          setProduct(prod);
          if (prod.categoryId || prod.category) {
            const sameCategory = prod.categoryId
              ? where("categoryId", "==", prod.categoryId)
              : where("category", "==", prod.category);
            const relSnap = await getDocs(
              query(
                collection(db, "products"),
                sameCategory,
                where("active", "==", true),
                limit(7),
              ),
            );
            if (active) {
              setRelatedProducts(
                relSnap.docs
                  .map((d) => ({ id: d.id, ...d.data() }) as Product)
                  .filter((p) => p.id !== prod.id)
                  .slice(0, 4),
              );
            }
          }
        } else {
          setProduct(null);
        }
      } catch (error) {
        console.error("Error product detail:", error);
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchData();
    return () => {
      active = false;
    };
  }, [id]);

  const totalPrice = product ? product.basePrice * quantity : 0;
  const pixPrice = totalPrice * (1 - Math.min(100, Math.max(0, pricing.pixDiscountPct)) / 100);
  const installments = Math.max(1, Math.floor(pricing.maxInstallments));
  const outOfStock = product?.stock === 0;
  const hasPrice = Boolean(product && product.basePrice > 0);

  const selectionSummary = `${selectedFinish.name} · ${selectedColor.name}`;

  const addCurrentToCart = () => {
    if (!product || product.basePrice <= 0) return false;
    addItem({
      id: `${product.id}__${selectedFinish.id}__${selectedColor.id}`,
      name: product.name,
      price: product.basePrice,
      quantity,
      image: productImages[0] ?? "",
      type: "PRODUCT",
      productId: product.id,
      options: {
        color: selectedColor.name,
        colorHex: selectedColor.hex,
        finish: selectedFinish.name,
        material: selectionSummary,
      },
    });
    trackAddToCart(totalPrice, product.name);
    return true;
  };

  const handleAddToCart = () => {
    if (!addCurrentToCart()) return;
    toast.success(`${product?.name} adicionado!`, {
      description: `${selectionSummary} · Qtd. ${quantity}`,
    });
    setShowAddedModal(true);
  };

  const handleBuyNow = () => {
    if (!product) return;
    if (outOfStock || !hasPrice) {
      window.open(
        waLink(
          `Olá INOVAPRO3D! Gostaria de encomendar: ${product.name} (${selectionSummary}, qtd. ${quantity}).`,
        ),
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }
    if (!addCurrentToCart()) return;
    navigate("/checkout");
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary/25 border-t-primary" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-2xl font-bold text-foreground">Produto não encontrado</h1>
        <p className="mt-2 text-sm text-secondary">
          Essa peça pode ter sido removida ou estar temporariamente indisponível.
        </p>
        <Link to="/catalogo" className="mt-6">
          <Button variant="outline">Voltar ao Catálogo</Button>
        </Link>
      </div>
    );
  }

  const activePhotoSrc = typeof activeMediaTab === "number" ? productImages[activeMediaTab] : null;
  const activePhotoFailed = activePhotoSrc ? failedImages[activePhotoSrc] : false;

  return (
    <div className="container-section py-6 pb-28 sm:py-10 lg:pb-16">
      <PageSEO
        title={product.name}
        description={`${product.name} em impressão 3D${product.category ? ` — ${product.category}` : ""}. Produção em Santa Maria do Pará — PA com envio nacional.`}
        path={`/produto/${product.id}`}
        image={productImages[0]}
      />

      <nav aria-label="Navegação de retorno" className="mb-5">
        <button
          type="button"
          onClick={() => {
            const origin = location.state as { from?: string; fromKey?: string } | null;
            if (origin?.fromKey) navigate(-1);
            else if (origin?.from) navigate(origin.from, { replace: true });
            else navigate("/catalogo", { replace: true });
          }}
          className="group inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-secondary transition-colors hover:text-primary"
        >
          <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Voltar</span>
        </button>
      </nav>

      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12 md:gap-8 lg:gap-12">
        {/* ÁREA DE MÍDIA */}
        <div className="space-y-4 md:col-span-6 md:sticky md:top-24">
          <div
            className={`relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-border bg-surface-card select-none md:aspect-square ${
              typeof activeMediaTab === "number" && activePhotoSrc && !activePhotoFailed
                ? "cursor-zoom-in"
                : ""
            }`}
            onClick={() => {
              if (typeof activeMediaTab === "number" && activePhotoSrc && !activePhotoFailed) {
                setImageZoom(1);
                setImageZoomOpen(true);
              }
            }}
            onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchStartX === null || typeof activeMediaTab !== "number") return;
              const dx = e.changedTouches[0].clientX - touchStartX;
              if (Math.abs(dx) > 44) {
                setActiveMediaTab(
                  dx < 0
                    ? Math.min(activeMediaTab + 1, Math.max(0, productImages.length - 1))
                    : Math.max(activeMediaTab - 1, 0),
                );
              }
              setTouchStartX(null);
            }}
          >
            {activeMediaTab === "3d" && hasModelUrl ? (
              <ErrorBoundary
                fallback={
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-surface-elevated text-dim">
                      <Box className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-semibold text-foreground">Visualização 3D</p>
                    <p className="mt-1 text-xs text-secondary">
                      Não foi possível carregar o modelo agora.
                    </p>
                  </div>
                }
              >
                <Suspense
                  fallback={
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-surface-elevated text-secondary">
                      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                      <span className="text-xs font-medium">Carregando prévia 3D…</span>
                    </div>
                  }
                >
                  <STLViewer
                    url={hasModelUrl}
                    color={selectedColor.hex}
                    colorName={selectedColor.name}
                    finishId={selectedFinish.id}
                    scale={1}
                  />
                </Suspense>
              </ErrorBoundary>
            ) : activePhotoSrc && !activePhotoFailed ? (
              <img
                key={activePhotoSrc}
                src={activePhotoSrc}
                alt={`${product.name} - Foto ${(activeMediaTab as number) + 1}`}
                fetchPriority={activeMediaTab === 0 ? "high" : "auto"}
                loading="eager"
                decoding="async"
                onError={() => setFailedImages((prev) => ({ ...prev, [activePhotoSrc]: true }))}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-surface-elevated text-dim">
                <Box className="h-10 w-10" />
                <span className="text-xs font-medium">Sem imagem</span>
              </div>
            )}

            {typeof activeMediaTab === "number" && productImages.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Foto anterior"
                  disabled={activeMediaTab === 0}
                  onClick={(event) => {
                    event.stopPropagation();
                    setActiveMediaTab(Math.max(0, activeMediaTab - 1));
                  }}
                  className="hidden sm:flex absolute left-3 top-1/2 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-slate-950/65 text-white backdrop-blur-xs transition-opacity hover:bg-slate-950/85 disabled:opacity-0"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Próxima foto"
                  disabled={activeMediaTab === productImages.length - 1}
                  onClick={(event) => {
                    event.stopPropagation();
                    setActiveMediaTab(Math.min(productImages.length - 1, activeMediaTab + 1));
                  }}
                  className="hidden sm:flex absolute right-3 top-1/2 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-slate-950/65 text-white backdrop-blur-xs transition-opacity hover:bg-slate-950/85 disabled:opacity-0"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>

                {/* Contador mobile + bolinhas indicadoras */}
                <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-slate-950/75 px-2.5 py-1 font-mono text-xs font-semibold text-white backdrop-blur-xs sm:hidden">
                  {activeMediaTab + 1} / {productImages.length}
                </span>
                <div
                  className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-slate-950/55 px-2.5 py-1.5 backdrop-blur-xs"
                  aria-hidden="true"
                >
                  {productImages.slice(0, 7).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeMediaTab ? "w-4 bg-white" : "w-1.5 bg-white/45"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}

            {typeof activeMediaTab === "number" && activePhotoSrc && !activePhotoFailed && (
              <button
                type="button"
                aria-label="Ampliar imagem"
                onClick={(event) => {
                  event.stopPropagation();
                  setImageZoom(1);
                  setImageZoomOpen(true);
                }}
                className="absolute right-3 top-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-slate-950/65 px-3.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-slate-950/85"
              >
                <Maximize2 className="h-4 w-4" /> Ampliar
              </button>
            )}
          </div>

          {/* MINIATURAS + BOTÃO 3D LAZY */}
          {(productImages.length > 0 || hasModelUrl) && (
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {productImages.map((img, idx) => (
                <button
                  key={img}
                  type="button"
                  aria-label={`Ver foto ${idx + 1}`}
                  aria-pressed={activeMediaTab === idx}
                  onClick={() => setActiveMediaTab(idx)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${
                    activeMediaTab === idx
                      ? "border-primary"
                      : "border-border opacity-70 hover:border-border-strong hover:opacity-100"
                  }`}
                >
                  <img
                    src={img}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                    width={64}
                    height={64}
                  />
                </button>
              ))}
              {hasModelUrl && (
                <button
                  type="button"
                  aria-pressed={activeMediaTab === "3d"}
                  onClick={() => setActiveMediaTab("3d")}
                  className={`flex h-16 min-w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-3 text-xs font-semibold transition-colors ${
                    activeMediaTab === "3d"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-surface-card text-secondary hover:border-border-strong hover:text-foreground"
                  }`}
                >
                  <Box className="h-4 w-4" />
                  <span>3D</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* INFORMAÇÕES E COMPRA */}
        <div className="space-y-5 md:col-span-6">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {product.category && (
                <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {product.category}
                </span>
              )}
              {outOfStock ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-500/15 dark:text-amber-300">
                  <Clock3 className="h-3.5 w-3.5" />
                  Sob encomenda · 2 a 5 dias úteis
                </span>
              ) : typeof product.stock === "number" && product.stock > 0 && product.stock <= 3 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-3 py-1 text-xs font-semibold text-white">
                  {product.stock === 1 ? "Última unidade" : `Apenas ${product.stock} em estoque`}
                </span>
              ) : null}
            </div>

            <h1 className="font-display text-[clamp(1.6rem,1.3rem+1.2vw,2.2rem)] font-bold leading-tight tracking-tight text-foreground break-words">
              {product.name}
            </h1>
            {product.description && (
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-secondary">
                {product.description}
              </p>
            )}
          </div>

          {/* SELETOR DE COR E ACABAMENTO (sincronizado ao 3D e ao carrinho) */}
          <MaterialColorSelector
            selectedFinish={selectedFinish}
            selectedColor={selectedColor}
            onFinishChange={setSelectedFinish}
            onColorChange={setSelectedColor}
            has3DModel={Boolean(hasModelUrl)}
            onPreview3D={() => setActiveMediaTab("3d")}
          />

          {/* BLOCO DE PREÇO E COMPRA */}
          <div className="space-y-4 rounded-2xl border border-border bg-surface-card p-5">
            {hasPrice ? (
              <div>
                {outOfStock && (
                  <p className="mb-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Preço de referência para produção sob encomenda (2 a 5 dias úteis)
                  </p>
                )}
                <p className="font-mono text-4xl font-bold leading-none tracking-tight text-foreground sm:text-[2.6rem]">
                  {formatBRL(totalPrice)}
                </p>
                {pricing.pixDiscountPct > 0 && (
                  <p className="mt-2.5 flex flex-wrap items-center gap-2 text-sm font-semibold text-buy">
                    <QrCode className="h-4 w-4 shrink-0" />
                    <span>{formatBRL(pixPrice)} à vista no Pix</span>
                    <span className="rounded-md bg-buy/12 px-2 py-0.5 text-xs font-bold text-buy">
                      {pricing.pixDiscountPct}% de desconto
                    </span>
                  </p>
                )}
                <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                  ou em até <span className="font-semibold text-foreground">{installments}x</span>{" "}
                  no cartão via Mercado Pago (juros da operadora conforme parcelas).
                </p>
              </div>
            ) : (
              <div>
                <p className="font-display text-2xl font-bold text-foreground">
                  Preço sob consulta
                </p>
                <p className="mt-1 text-xs text-secondary">
                  Solicite orçamento rápido pelo WhatsApp com a cor e acabamento desejados.
                </p>
              </div>
            )}

            {/* Quantidade */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-secondary">Quantidade</span>
              <div className="flex items-center rounded-xl border border-border-strong bg-surface">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="flex h-11 w-11 items-center justify-center rounded-l-xl text-lg font-semibold text-foreground transition-colors hover:bg-surface-elevated"
                  aria-label="Diminuir quantidade"
                >
                  −
                </button>
                <span className="w-10 text-center font-mono text-base font-bold text-foreground">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(Math.min(99, quantity + 1))}
                  className="flex h-11 w-11 items-center justify-center rounded-r-xl text-lg font-semibold text-foreground transition-colors hover:bg-surface-elevated"
                  aria-label="Aumentar quantidade"
                >
                  +
                </button>
              </div>
            </div>

            {/* CTAs */}
            <div className="space-y-2.5">
              <button
                ref={addToCartRef}
                type="button"
                onClick={handleBuyNow}
                className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-buy px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-buy-dark active:scale-[0.99]"
              >
                {outOfStock || !hasPrice ? (
                  <MessageCircle className="h-5 w-5" />
                ) : (
                  <Zap className="h-5 w-5" />
                )}
                {outOfStock || !hasPrice ? "Encomendar pelo WhatsApp" : "Comprar agora"}
              </button>
              {!outOfStock && hasPrice && (
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated active:scale-[0.99]"
                >
                  <ShoppingCart className="h-5 w-5 text-primary" />
                  Adicionar ao carrinho
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4 text-xs font-medium text-secondary">
              <span className="text-dim">Formas de pagamento:</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-buy/10 px-2.5 py-1 text-buy">
                <QrCode className="h-3.5 w-3.5" /> Pix com desconto
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-elevated px-2.5 py-1 text-foreground">
                <CreditCard className="h-3.5 w-3.5 text-primary" /> Cartão via Mercado Pago
              </span>
            </div>
          </div>

          {/* ESPECIFICAÇÕES + COMPARTILHAR */}
          <div className="flex flex-wrap items-center gap-2">
            {!!product.technical?.weight && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-card px-3 py-2 text-xs font-medium text-secondary">
                <Weight className="h-4 w-4 text-primary" />
                <span>~{product.technical.weight} g</span>
              </div>
            )}

            <div ref={shareRef} className="relative ml-auto">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface-card px-3.5 text-xs font-semibold text-secondary transition-colors hover:border-border-strong hover:text-foreground"
                aria-label="Compartilhar produto"
              >
                <Share2 className="h-4 w-4" />
                <span>Compartilhar</span>
              </button>

              <AnimatePresence>
                {showShareMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-border bg-surface-card shadow-xl"
                  >
                    <div className="space-y-0.5 p-1.5">
                      <a
                        href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`${product.name} — INOVAPRO3D\n${window.location.href}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setShowShareMenu(false)}
                        className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-foreground hover:bg-surface-elevated"
                      >
                        <MessageCircle className="h-4 w-4 text-buy" />
                        <span>WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopyLink();
                          setShowShareMenu(false);
                        }}
                        className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-foreground hover:bg-surface-elevated"
                      >
                        {linkCopied ? (
                          <Check className="h-4 w-4 text-buy" />
                        ) : (
                          <Copy className="h-4 w-4 text-dim" />
                        )}
                        <span>{linkCopied ? "Link copiado!" : "Copiar link"}</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {!product.hideDimensions &&
            product.baseDimensions &&
            (product.baseDimensions.x || product.baseDimensions.y || product.baseDimensions.z) && (
              <div className="space-y-3 rounded-2xl border border-border bg-surface-card p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-dim">
                  Dimensões aproximadas
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: "Largura", value: product.baseDimensions.x },
                    { label: "Comprimento", value: product.baseDimensions.y },
                    { label: "Altura", value: product.baseDimensions.z },
                  ]
                    .filter((dim) => !!dim.value)
                    .map((dim) => (
                      <div
                        key={dim.label}
                        className="flex items-baseline gap-1 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs"
                      >
                        <span className="font-medium text-dim">{dim.label}:</span>
                        <span className="font-mono font-bold text-foreground">{dim.value} mm</span>
                      </div>
                    ))}
                </div>
                <a
                  href={waLink(
                    `Olá INOVAPRO3D! Tenho interesse em um tamanho personalizado para: ${product.name}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  Precisa em outro tamanho? Solicitar pelo WhatsApp →
                </a>
              </div>
            )}
        </div>
      </div>

      {/* Avaliações */}
      <ProductReviews productId={product.id} />

      {/* Relacionados */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 sm:mt-20">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Mesma categoria
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-foreground sm:text-2xl">
                Você também pode gostar
              </h2>
            </div>
            <Link
              to={`/catalogo?categoria=${categoryNameToSlug(product.category)}`}
              className="inline-flex min-h-11 items-center gap-1 px-1 text-xs font-semibold text-primary hover:text-primary-dark"
            >
              Ver todos <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
            {relatedProducts.map((rel) => (
              <Link
                key={rel.id}
                to={`/produto/${rel.id}`}
                state={{ from: location.pathname }}
                className="group overflow-hidden rounded-2xl border border-border bg-surface-card transition-colors hover:border-primary/40"
              >
                <div className="aspect-square overflow-hidden bg-surface-elevated">
                  {rel.images?.[0] ? (
                    <img
                      src={rel.images[0]}
                      alt={rel.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-dim">
                      <Box className="h-7 w-7" />
                      <span className="text-xs">Sem imagem</span>
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <p className="line-clamp-2 text-xs font-semibold text-foreground">{rel.name}</p>
                  <p className="mt-1.5 font-mono text-sm font-bold text-primary">
                    {formatBRL(rel.basePrice || 0)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Modal adicionado ao carrinho (bottom-sheet no mobile) */}
      <ResponsiveSheet
        open={showAddedModal}
        onClose={() => setShowAddedModal(false)}
        title="Produto no carrinho"
        subtitle="Finalize agora ou continue escolhendo outras peças."
        titleId="added-modal-title"
        closeLabel="Fechar"
        icon={<CheckCircle2 className="h-6 w-6 text-buy" />}
        footer={
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-12"
              onClick={() => setShowAddedModal(false)}
            >
              Continuar vendo
            </Button>
            <Button type="button" className="min-h-12 gap-2" onClick={() => navigate("/checkout")}>
              Finalizar pedido <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        }
      >
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-sm font-semibold text-foreground">{product.name}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-dim">
            <span
              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-border-strong"
              style={{ backgroundColor: selectedColor.hex }}
              aria-hidden="true"
            />
            <span className="truncate">
              {selectionSummary} · Qtd. {quantity}
            </span>
          </p>
          <p className="mt-2 font-mono text-lg font-bold text-primary">{formatBRL(totalPrice)}</p>
        </div>
      </ResponsiveSheet>

      {/* Galeria ampliada */}
      <AnimatePresence>
        {imageZoomOpen && typeof activeMediaTab === "number" && productImages[activeMediaTab] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex flex-col bg-slate-950/95 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={`Imagem ampliada de ${product.name}`}
            onClick={() => setImageZoomOpen(false)}
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 text-white sm:px-6">
              <p className="truncate text-xs font-semibold text-slate-200">
                {product.name} · {activeMediaTab + 1} de {productImages.length}
              </p>
              <button
                type="button"
                onClick={() => setImageZoomOpen(false)}
                aria-label="Fechar imagem ampliada"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 sm:p-8"
              onClick={(event) => event.stopPropagation()}
              onWheel={(event) => {
                event.preventDefault();
                setImageZoom((current) =>
                  Math.min(4, Math.max(1, current + (event.deltaY < 0 ? 0.25 : -0.25))),
                );
              }}
            >
              <motion.img
                key={activeMediaTab}
                src={productImages[activeMediaTab]}
                alt={`${product.name} ampliado`}
                className="max-h-full max-w-full select-none object-contain"
                style={{ scale: imageZoom }}
                drag={imageZoom > 1}
                dragConstraints={{ left: -500, right: 500, top: -500, bottom: 500 }}
                dragElastic={0.08}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
                onDoubleClick={() => setImageZoom((current) => (current > 1 ? 1 : 2))}
              />
              {activeMediaTab > 0 && (
                <button
                  type="button"
                  aria-label="Imagem anterior"
                  onClick={() => {
                    setActiveMediaTab(activeMediaTab - 1);
                    setImageZoom(1);
                  }}
                  className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-slate-950/70 text-white hover:bg-slate-950 sm:left-6"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {activeMediaTab < productImages.length - 1 && (
                <button
                  type="button"
                  aria-label="Próxima imagem"
                  onClick={() => {
                    setActiveMediaTab(activeMediaTab + 1);
                    setImageZoom(1);
                  }}
                  className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-slate-950/70 text-white hover:bg-slate-950 sm:right-6"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-center gap-3 border-t border-white/10 px-4 py-3 text-white">
              <button
                type="button"
                aria-label="Diminuir zoom"
                disabled={imageZoom <= 1}
                onClick={(event) => {
                  event.stopPropagation();
                  setImageZoom((current) => Math.max(1, current - 0.25));
                }}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 disabled:opacity-35"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-16 text-center font-mono text-xs font-bold">
                {Math.round(imageZoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Aumentar zoom"
                disabled={imageZoom >= 4}
                onClick={(event) => {
                  event.stopPropagation();
                  setImageZoom((current) => Math.min(4, current + 0.25));
                }}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 disabled:opacity-35"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Barra sticky de compra mobile — 100% opaca com safe-area */}
      <AnimatePresence>
        {showStickyBar && (
          <motion.div
            initial={{ y: 72, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 72, opacity: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 32 }}
            className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface-card pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(15,23,42,0.08)] lg:hidden"
          >
            <div className="mx-auto flex max-w-3xl items-center gap-2.5 px-4 pt-3">
              {productImages[0] && (
                <img
                  src={productImages[0]}
                  alt=""
                  className="h-11 w-11 shrink-0 rounded-xl border border-border object-cover"
                  loading="lazy"
                  decoding="async"
                  width={44}
                  height={44}
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-foreground">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-border-strong"
                    style={{ backgroundColor: selectedColor.hex }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{selectionSummary}</span>
                </p>
                {hasPrice ? (
                  <p className="truncate font-mono text-sm font-bold text-foreground">
                    {formatBRL(totalPrice)}
                    {pricing.pixDiscountPct > 0 && (
                      <span className="ml-1.5 text-xs font-semibold text-buy">
                        · {formatBRL(pixPrice)} Pix
                      </span>
                    )}
                  </p>
                ) : (
                  <p className="text-xs font-medium text-secondary">Sob encomenda</p>
                )}
              </div>
              {!outOfStock && hasPrice && (
                <button
                  type="button"
                  onClick={handleAddToCart}
                  aria-label="Adicionar ao carrinho"
                  title="Adicionar ao carrinho"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-strong bg-surface text-foreground transition-colors hover:bg-surface-elevated"
                >
                  <ShoppingCart className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleBuyNow}
                className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-buy px-4 text-xs font-semibold text-white transition-colors hover:bg-buy-dark"
              >
                {outOfStock || !hasPrice ? (
                  <MessageCircle className="h-4 w-4" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
                {outOfStock || !hasPrice ? "Encomendar" : "Comprar"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
