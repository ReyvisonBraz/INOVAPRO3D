import { useMemo, useState, useCallback, useRef } from "react";
import { PageSEO } from "../../components/seo/PageSEO";
import {
  Search,
  ShoppingCart,
  Box,
  ChevronRight,
  ChevronLeft,
  SlidersHorizontal,
  X,
  Check,
} from "lucide-react";
import { useFirestoreCollection } from "../../hooks/useFirestoreCollection";
import { motion, AnimatePresence } from "framer-motion";
import { useCart } from "../../contexts/CartContext";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";
import { ProductCard } from "../../components/ui/ProductCard";
import { ProductCardSkeleton } from "../../components/ui/ProductCardSkeleton";
import { ResponsiveSheet } from "../../components/ui/ResponsiveSheet";
import { SPRING_PILL } from "../../lib/motion";
import {
  getCategoryPath,
  getAllDescendantIds,
  categorySlug,
  findCategoryBySlug,
} from "../../lib/categoryTree";
import { filterProductsByCategory } from "../../lib/productCategory";
import type { Product, ShowcaseItem, Category, FirestoreDate } from "../../types/domain";

const GROUP_PREVIEW_LIMIT = 6;

function createdAtSeconds(value?: FirestoreDate): number {
  if (!value) return 0;
  if (typeof value === "object" && "seconds" in value) {
    return Number(value.seconds) || 0;
  }
  return 0;
}

const byOrder = (a: Category, b: Category) => (a.order ?? 999) - (b.order ?? 999);

export default function Catalog() {
  const { addItem } = useCart();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: showcase } = useFirestoreCollection<ShowcaseItem>("showcase", {
    silent: true,
    transform: (items) => items.filter((item) => item.active !== false && Boolean(item.image)),
  });
  const {
    data: products,
    loading: productsLoading,
    error: fetchError,
    refetch: fetchData,
  } = useFirestoreCollection<Product>("products", {
    constraints: (fs) => [fs.where("active", "==", true)],
  });
  const { data: categoriesData } = useFirestoreCollection<Category>("categories", {
    transform: (items) => items.filter((c) => c.active !== false),
    silent: true,
  });
  const loading = productsLoading;
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("q") || "");
  const [sortBy, setSortBy] = useState<"name" | "price-asc" | "price-desc" | "newest">("name");
  const [activeSlide, setActiveSlide] = useState(0);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const urlCategory = searchParams.get("categoria") || "";

  // Deriva a categoria selecionada diretamente da URL + árvore de categorias (sem setState em useEffect).
  const selectedCategory = useMemo(() => {
    if (!urlCategory) return "TODOS";
    const found = findCategoryBySlug(categoriesData, urlCategory);
    return found ? found.id : "TODOS";
  }, [urlCategory, categoriesData]);

  const rootCategories = useMemo(
    () => categoriesData.filter((c) => !c.parentId).sort(byOrder),
    [categoriesData],
  );

  const childrenOf = useMemo(() => {
    const map = new Map<string, Category[]>();
    for (const cat of categoriesData) {
      if (!cat.parentId) continue;
      const list = map.get(cat.parentId);
      if (list) list.push(cat);
      else map.set(cat.parentId, [cat]);
    }
    for (const list of map.values()) list.sort(byOrder);
    return map;
  }, [categoriesData]);

  const orphanNames = useMemo(() => {
    const known = new Set(categoriesData.map((c) => c.name.trim().toUpperCase()));
    const seen = new Set<string>();
    const names: string[] = [];
    for (const product of products) {
      const name = product.category?.trim().toUpperCase();
      if (!name || product.categoryId || known.has(name) || seen.has(name)) continue;
      seen.add(name);
      names.push(product.category);
    }
    return names;
  }, [products, categoriesData]);

  const categoryCount = categoriesData.length + orphanNames.length;

  const breadcrumb = useMemo(
    () => (selectedCategory === "TODOS" ? [] : getCategoryPath(categoriesData, selectedCategory)),
    [selectedCategory, categoriesData],
  );

  const handleCategorySelect = (categoryId: string) => {
    const next = new URLSearchParams(searchParams);
    if (categoryId === "TODOS") next.delete("categoria");
    else next.set("categoria", categorySlug(categoriesData, categoryId));
    setSearchParams(next);
  };

  const handleAddToCart = useCallback(
    (product: Product) => {
      addItem({
        id: product.id,
        name: product.name,
        price: product.basePrice,
        quantity: 1,
        image: product.images[0],
        type: "PRODUCT",
        productId: product.id,
      });
      toast.success(`${product.name} adicionado!`, { icon: <ShoppingCart className="h-4 w-4" /> });
    },
    [addItem],
  );

  const groups = useMemo(() => {
    const sortProducts = (list: Product[]) => {
      if (sortBy === "price-asc")
        return [...list].sort((a, b) => (a.basePrice || 0) - (b.basePrice || 0));
      if (sortBy === "price-desc")
        return [...list].sort((a, b) => (b.basePrice || 0) - (a.basePrice || 0));
      if (sortBy === "newest")
        return [...list].sort(
          (a, b) => createdAtSeconds(b.createdAt) - createdAtSeconds(a.createdAt),
        );
      return [...list].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    };

    const term = searchTerm.toLowerCase().trim();
    const matchesTerm = (p: Product) =>
      !term || p.name.toLowerCase().includes(term) || p.description?.toLowerCase().includes(term);

    const directOf = (categoryId: string) =>
      sortProducts(
        filterProductsByCategory(categoriesData, products, categoryId, {
          includeDescendants: false,
        }).filter(matchesTerm),
      );

    const groupsList: { category: string; categoryId?: string; products: Product[] }[] = [];

    if (selectedCategory === "TODOS") {
      for (const cat of rootCategories) {
        groupsList.push({
          category: cat.name,
          categoryId: cat.id,
          products: sortProducts(
            filterProductsByCategory(categoriesData, products, cat.id, {
              includeDescendants: true,
            }).filter(matchesTerm),
          ),
        });
      }
      for (const name of orphanNames) {
        const normalized = name.trim().toUpperCase();
        groupsList.push({
          category: name,
          products: sortProducts(
            products.filter(
              (p) =>
                !p.categoryId &&
                (p.category?.trim().toUpperCase() ?? "") === normalized &&
                matchesTerm(p),
            ),
          ),
        });
      }
      return groupsList;
    }

    for (const id of getAllDescendantIds(categoriesData, selectedCategory)) {
      const catProducts = directOf(id);
      if (catProducts.length === 0) continue;
      groupsList.push({
        category: categoriesData.find((c) => c.id === id)?.name ?? "",
        products: catProducts,
      });
    }
    return groupsList;
  }, [products, categoriesData, rootCategories, orphanNames, selectedCategory, searchTerm, sortBy]);

  const visibleProducts = useMemo(() => {
    const seen = new Set<string>();
    return groups
      .flatMap((group) => group.products)
      .filter((product) => !seen.has(product.id) && seen.add(product.id));
  }, [groups]);

  const totalVisible = visibleProducts.length;
  const showGrouped = selectedCategory === "TODOS";
  const nonEmptyGroups = useMemo(() => groups.filter((g) => g.products.length > 0), [groups]);

  // Exibe somente categorias raiz em "TODOS" (elimina chips duplicados como GAMES ×3).
  const tabCategories = useMemo(() => {
    if (selectedCategory === "TODOS") return rootCategories;
    const selected = categoriesData.find((c) => c.id === selectedCategory);
    if (!selected) return rootCategories;
    const children = childrenOf.get(selected.id) ?? [];
    if (children.length > 0) return [selected, ...children];
    if (selected.parentId) {
      const parent = categoriesData.find((c) => c.id === selected.parentId);
      const siblings = childrenOf.get(selected.parentId) ?? [selected];
      return parent ? [parent, ...siblings] : siblings;
    }
    return [selected];
  }, [selectedCategory, categoriesData, rootCategories, childrenOf]);

  const safeSlide = showcase.length > 0 ? activeSlide % showcase.length : 0;

  return (
    <div className="min-h-screen">
      <PageSEO
        title="Catálogo"
        description="Explore peças impressas em 3D: colecionáveis, decoração, utilidades, articulados e games. Produção em Santa Maria do Pará — PA com entrega nacional."
        path="/catalogo"
      />

      <div className="container-section pb-6 pt-8 sm:pb-8 sm:pt-12">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Catálogo oficial
        </p>
        <h1 className="mt-1 font-display text-[clamp(1.85rem,1.4rem+1.8vw,2.75rem)] font-bold leading-tight tracking-tight text-foreground">
          Encontre sua próxima peça
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-secondary">
          Peças impressas em Santa Maria do Pará — PA com envio para todo o Brasil.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-medium text-dim">
          <span>
            {products.length} {products.length === 1 ? "modelo" : "modelos"}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {categoryCount} {categoryCount === 1 ? "categoria" : "categorias"}
          </span>
        </div>
      </div>

      <div className="container-section pb-16">
        {showcase.length > 0 && (
          <section className="mb-6 sm:mb-8" aria-label="Destaques do catálogo">
            <div
              className="relative h-[160px] touch-pan-y overflow-hidden rounded-2xl border border-border bg-surface-card sm:h-[200px]"
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = touchStartXRef.current;
                const endX = e.changedTouches[0]?.clientX;
                touchStartXRef.current = null;
                if (startX === null || endX === undefined || showcase.length <= 1) return;
                const delta = endX - startX;
                if (Math.abs(delta) > 45) {
                  setActiveSlide((p) =>
                    delta < 0
                      ? (p + 1) % showcase.length
                      : (p - 1 + showcase.length) % showcase.length,
                  );
                }
              }}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={showcase[safeSlide].id || safeSlide}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="absolute inset-0"
                >
                  <div className="absolute inset-0 z-10 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
                  <img
                    src={showcase[safeSlide].image}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                    alt={showcase[safeSlide].title}
                  />
                  <div className="absolute bottom-4 left-4 right-24 z-20 max-w-xl sm:bottom-6 sm:left-6 sm:right-32">
                    {showcase[safeSlide].category && (
                      <span className="mb-1.5 inline-block rounded-md bg-primary px-2 py-0.5 text-xs font-semibold text-white">
                        {showcase[safeSlide].category}
                      </span>
                    )}
                    <h2 className="line-clamp-2 font-display text-lg font-bold leading-tight text-white sm:text-2xl">
                      {showcase[safeSlide].title}
                    </h2>
                  </div>
                </motion.div>
              </AnimatePresence>

              {showcase.length > 1 && (
                <div className="absolute bottom-3 right-3 z-20 flex gap-2 sm:bottom-5 sm:right-5">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveSlide((p) => (p - 1 + showcase.length) % showcase.length)
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-950/65 text-white backdrop-blur-xs transition-colors hover:bg-slate-950/85"
                    aria-label="Destaque anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSlide((p) => (p + 1) % showcase.length)}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-950/65 text-white backdrop-blur-xs transition-colors hover:bg-slate-950/85"
                    aria-label="Próximo destaque"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Busca, ordenação e filtros — barra fixa compacta no mobile */}
        <div className="sticky top-16 z-30 -mx-4 mb-5 flex flex-col gap-2.5 border-b border-border bg-surface/95 px-4 py-2.5 backdrop-blur-md sm:static sm:mx-0 sm:mb-8 sm:border-b-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dim" />
              <input
                type="search"
                placeholder="Buscar modelos..."
                aria-label="Buscar modelos"
                className="min-h-11 w-full rounded-xl border border-border-strong bg-surface-card py-2.5 pl-10 pr-11 text-sm text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Limpar busca"
                  className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-dim transition-colors hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsFilterSheetOpen(true)}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-border-strong bg-surface-card px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated sm:hidden"
              aria-label="Filtrar e ordenar produtos"
            >
              <SlidersHorizontal className="h-4 w-4 text-primary" />
              <span>Filtrar</span>
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="hidden min-h-11 cursor-pointer rounded-xl border border-border-strong bg-surface-card px-3.5 py-2.5 text-sm font-medium text-foreground outline-none transition-colors focus:border-primary sm:block"
              aria-label="Ordenar produtos"
            >
              <option value="name">Mais relevantes (A–Z)</option>
              <option value="newest">Mais recentes</option>
              <option value="price-asc">Menor preço</option>
              <option value="price-desc">Maior preço</option>
            </select>
          </div>

          {breadcrumb.length > 0 && (
            <nav
              className="flex flex-wrap items-center gap-1.5 text-xs font-medium"
              aria-label="Caminho de categorias"
            >
              <button
                type="button"
                onClick={() => handleCategorySelect("TODOS")}
                className="inline-flex min-h-9 items-center px-1 text-dim transition-colors hover:text-primary"
              >
                Catálogo
              </button>
              {breadcrumb.map((cat, idx) => (
                <span key={cat.id} className="flex items-center gap-1.5">
                  <ChevronRight className="h-3.5 w-3.5 text-subtle" />
                  {idx === breadcrumb.length - 1 ? (
                    <span className="font-semibold text-primary">{cat.name}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCategorySelect(cat.id)}
                      className="inline-flex min-h-9 items-center px-1 text-secondary transition-colors hover:text-primary"
                    >
                      {cat.name}
                    </button>
                  )}
                </span>
              ))}
            </nav>
          )}

          <nav
            className="flex gap-2 overflow-x-auto pb-0.5 no-scrollbar"
            aria-label="Filtrar por categoria"
          >
            <button
              type="button"
              onClick={() => handleCategorySelect("TODOS")}
              aria-pressed={selectedCategory === "TODOS"}
              className={`relative min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                selectedCategory === "TODOS"
                  ? "border-primary text-white"
                  : "border-border bg-surface-card text-secondary hover:border-border-strong hover:text-foreground"
              }`}
            >
              {selectedCategory === "TODOS" && (
                <motion.span
                  layoutId="catalog-cat-pill"
                  transition={SPRING_PILL}
                  className="absolute inset-0 rounded-[11px] bg-primary"
                />
              )}
              <span className="relative z-10">Todos</span>
            </button>
            {tabCategories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategorySelect(cat.id)}
                  aria-pressed={active}
                  className={`relative min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "border-primary text-white"
                      : "border-border bg-surface-card text-secondary hover:border-border-strong hover:text-foreground"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="catalog-cat-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-[11px] bg-primary"
                    />
                  )}
                  <span className="relative z-10">{cat.name}</span>
                </button>
              );
            })}
          </nav>

          {!loading && (
            <p className="self-end text-xs font-medium text-dim">
              {totalVisible} {totalVisible === 1 ? "resultado" : "resultados"}
            </p>
          )}
        </div>

        {loading && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, j) => (
              <ProductCardSkeleton key={j} />
            ))}
          </div>
        )}

        {!loading && visibleProducts.length > 0 && showGrouped && (
          <div className="space-y-10 sm:space-y-14">
            {nonEmptyGroups.map((group) => (
              <section key={group.categoryId ?? group.category}>
                <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5">
                  <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
                    {group.category}
                    <span className="ml-2 font-mono text-xs font-medium text-dim">
                      ({group.products.length})
                    </span>
                  </h2>
                  {group.categoryId && group.products.length > GROUP_PREVIEW_LIMIT && (
                    <button
                      type="button"
                      onClick={() => handleCategorySelect(group.categoryId!)}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 px-1 text-xs font-semibold text-primary transition-colors hover:text-primary-dark"
                    >
                      Ver todos
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                  {group.products.slice(0, GROUP_PREVIEW_LIMIT).map((product) => (
                    <ProductCard key={product.id} product={product} onAdd={handleAddToCart} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {!loading && visibleProducts.length > 0 && !showGrouped && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} onAdd={handleAddToCart} />
            ))}
          </section>
        )}

        {!loading && fetchError && products.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
            <p className="text-sm font-medium text-secondary">
              Não foi possível carregar os produtos agora.
            </p>
            <button
              type="button"
              onClick={fetchData}
              className="min-h-11 rounded-xl bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-dark"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {!loading && !fetchError && visibleProducts.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center sm:py-24">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-card text-dim">
              <Box className="h-6 w-6" />
            </div>
            <h3 className="font-display text-base font-bold text-foreground">
              Nenhum modelo encontrado
            </h3>
            <p className="mt-1 max-w-xs text-sm text-secondary">
              Tente ajustar os filtros ou buscar por outro termo.
            </p>
            {(searchTerm || selectedCategory !== "TODOS") && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  handleCategorySelect("TODOS");
                }}
                className="mt-4 min-h-11 rounded-xl border border-border-strong bg-surface-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
              >
                Limpar filtros
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom-sheet de ordenação e categorias no mobile */}
      <ResponsiveSheet
        open={isFilterSheetOpen}
        onClose={() => setIsFilterSheetOpen(false)}
        title="Filtrar e ordenar"
        subtitle="Ajuste a exibição do catálogo"
        icon={<SlidersHorizontal className="h-5 w-5" />}
        closeLabel="Fechar filtros"
        footer={
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSortBy("name");
                handleCategorySelect("TODOS");
                setIsFilterSheetOpen(false);
              }}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-4 text-sm font-semibold text-foreground hover:bg-surface-elevated"
            >
              Limpar
            </button>
            <button
              type="button"
              onClick={() => setIsFilterSheetOpen(false)}
              className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark"
            >
              Ver {totalVisible} itens
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <div>
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-dim">
              Ordenar por
            </p>
            <div className="space-y-2">
              {(
                [
                  { id: "name", label: "Mais relevantes (A–Z)" },
                  { id: "newest", label: "Mais recentes" },
                  { id: "price-asc", label: "Menor preço" },
                  { id: "price-desc", label: "Maior preço" },
                ] as const
              ).map((option) => {
                const active = sortBy === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSortBy(option.id)}
                    className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-4 text-sm font-semibold transition-colors ${
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface text-foreground hover:bg-surface-elevated"
                    }`}
                  >
                    <span>{option.label}</span>
                    {active && <Check className="h-4 w-4" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-dim">
              Categoria
            </p>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleCategorySelect("TODOS")}
                className={`flex min-h-11 w-full items-center justify-between rounded-xl border px-4 text-sm font-semibold transition-colors ${
                  selectedCategory === "TODOS"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-surface text-foreground hover:bg-surface-elevated"
                }`}
              >
                <span>Todas as categorias</span>
                {selectedCategory === "TODOS" && <Check className="h-4 w-4" />}
              </button>
              {tabCategories.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategorySelect(cat.id)}
                    className={`flex min-h-11 w-full items-center justify-between rounded-xl border px-4 text-sm font-semibold transition-colors ${
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface text-foreground hover:bg-surface-elevated"
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    {active && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </ResponsiveSheet>
    </div>
  );
}
