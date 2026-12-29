import {
  ArrowRight,
  BookOpen,
  Box,
  Building2,
  Calculator,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Home,
  type LucideIcon,
  LogOut,
  Menu,
  ShoppingBag,
  User as UserIcon,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BrandLogo } from "../brand/BrandLogo";
import { Button } from "../ui/Button";
import { ThemeToggle } from "../ui/ThemeToggle";
import { CartSheet } from "./CartSheet";
import { PushBell } from "../notifications/PushBell";
import { useAuth } from "../../contexts/AuthContext";
import { useCart } from "../../contexts/CartContext";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { SPRING_PILL, SPRING_SHEET, SPRING_TACTILE } from "../../lib/motion";
import {
  buildCategoryTree,
  categoryNameToSlug,
  type CategoryTreeNode,
} from "../../lib/categoryTree";
import { useFirestoreCollection } from "../../hooks/useFirestoreCollection";
import type { Category } from "../../types/domain";

export function Navbar() {
  const { user, profile, loginWithGoogle, logout } = useAuth();
  const { totalItems: cartCount, isOpen: isCartOpen, openCart, closeCart } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  // Guarda a key da rota em que o menu foi aberto: fecha automaticamente ao navegar sem useEffect.
  const [openMenuLocationKey, setOpenMenuLocationKey] = useState<string | null>(null);
  const isMobileMenuOpen = openMenuLocationKey === location.key;
  const setIsMobileMenuOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    setOpenMenuLocationKey((current) => {
      const currentlyOpen = current === location.key;
      const shouldOpen = typeof next === "function" ? next(currentlyOpen) : next;
      return shouldOpen ? location.key : null;
    });
  };

  const [scrolled, setScrolled] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const catalogRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(isMobileMenuOpen);

  useEffect(() => {
    let ticking = false;
    const evaluate = () => {
      ticking = false;
      setScrolled((prev) => {
        const y = window.scrollY;
        return prev ? y > 12 : y > 28;
      });
    };
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(evaluate);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
      if (catalogRef.current && !catalogRef.current.contains(event.target as Node)) {
        setIsCatalogOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsProfileMenuOpen(false);
        setIsCatalogOpen(false);
        setOpenMenuLocationKey(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const { data: categories } = useFirestoreCollection<Category>("categories", {
    enabled: isCatalogOpen || isMobileMenuOpen,
    transform: (cats) => cats.filter((c) => c.active !== false),
    silent: true,
  });
  const categoryTree = useMemo(() => buildCategoryTree(categories), [categories]);

  const navLinks = [
    { name: "Início", path: "/", icon: Home },
    { name: "Como Funciona", path: "/conhecimento", icon: BookOpen },
    { name: "Sobre", path: "/sobre", icon: Building2 },
  ];

  const adminLinks = [{ name: "Calculadora", path: "/calculadora", icon: Calculator }];

  const handleLogin = async () => {
    try {
      await loginWithGoogle();
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      if (from && from !== "/") {
        navigate(from, { replace: true });
      }
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const closeMenus = () => {
    setOpenMenuLocationKey(null);
    setIsCatalogOpen(false);
    setIsProfileMenuOpen(false);
  };

  return (
    <>
      <nav
        aria-label="Navegação principal"
        className={`fixed left-0 right-0 top-0 z-50 flex h-16 items-center justify-between gap-2 px-3.5 transition-all duration-200 sm:px-6 lg:px-8 ${
          scrolled
            ? "border-b border-border bg-surface/95 shadow-xs backdrop-blur-md"
            : "border-b border-border/60 bg-surface/90 backdrop-blur-sm"
        }`}
      >
        <Link
          to="/"
          onClick={closeMenus}
          className="group flex shrink-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          <BrandLogo
            markClassName="h-8 w-8 sm:h-9 sm:w-9"
            wordmarkClassName="text-[15px] sm:text-lg"
          />
        </Link>

        <div className="hidden items-center gap-1 rounded-2xl border border-border bg-surface-card p-1 shadow-xs lg:flex">
          <NavPill
            name={navLinks[0].name}
            path={navLinks[0].path}
            icon={navLinks[0].icon}
            active={location.pathname === "/"}
          />

          <div ref={catalogRef} className="relative">
            <button
              type="button"
              onClick={() => setIsCatalogOpen((v) => !v)}
              aria-expanded={isCatalogOpen}
              className={`relative flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
                location.pathname === "/catalogo" || isCatalogOpen
                  ? "text-white"
                  : "text-secondary hover:bg-surface-elevated hover:text-foreground"
              }`}
            >
              {(location.pathname === "/catalogo" || isCatalogOpen) && (
                <motion.span
                  layoutId="desktop-nav-pill"
                  transition={SPRING_PILL}
                  className="absolute inset-0 -z-0 rounded-xl bg-primary"
                />
              )}
              <Folder className="relative z-10 h-4 w-4" />
              <span className="relative z-10">Catálogo</span>
              <ChevronDown
                className={`relative z-10 h-3.5 w-3.5 transition-transform ${isCatalogOpen ? "rotate-180" : ""}`}
              />
            </button>

            <AnimatePresence>
              {isCatalogOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className="absolute left-1/2 top-full mt-2 w-72 -translate-x-1/2 origin-top"
                >
                  <div className="max-h-[60vh] overflow-y-auto rounded-2xl border border-border bg-surface-card p-2 shadow-xl">
                    <Link
                      to="/catalogo"
                      onClick={() => setIsCatalogOpen(false)}
                      className="mb-1 flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                    >
                      <Box className="h-4 w-4" />
                      Ver todo o catálogo
                    </Link>

                    {categoryTree.length === 0 && (
                      <p className="px-3.5 py-3 text-center text-xs text-dim">
                        Nenhuma categoria encontrada
                      </p>
                    )}

                    {categoryTree.map((node) => (
                      <CatalogDropdownItem
                        key={node.category.id}
                        node={node}
                        depth={0}
                        onClose={() => setIsCatalogOpen(false)}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {navLinks.slice(1).map((link) => (
            <NavPill
              key={link.path}
              name={link.name}
              path={link.path}
              icon={link.icon}
              active={location.pathname === link.path}
            />
          ))}

          {profile?.role === "ADMIN" && (
            <>
              <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
              {adminLinks.map((link) => (
                <NavPill
                  key={link.path}
                  name={link.name}
                  path={link.path}
                  icon={link.icon}
                  active={location.pathname === link.path}
                />
              ))}
              <NavPill name="Painel" path="/admin" active={location.pathname === "/admin"} />
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggle />

          <PushBell />

          <button
            type="button"
            onClick={openCart}
            className="relative hidden h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-card text-foreground transition-colors hover:border-border-strong hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:flex"
            aria-label={`Abrir carrinho${cartCount > 0 ? ` (${cartCount} ${cartCount === 1 ? "item" : "itens"})` : ""}`}
          >
            <ShoppingBag className="h-5 w-5" />
            <AnimatePresence>
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={SPRING_TACTILE}
                  className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 font-mono text-xs font-bold text-white"
                >
                  {cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          <div className="hidden h-7 w-px bg-border md:block" aria-hidden="true" />

          <div className="hidden md:flex">
            {user ? (
              <ProfileMenu
                user={user}
                profileRole={profile?.role || "CUSTOMER"}
                isOpen={isProfileMenuOpen}
                setIsOpen={setIsProfileMenuOpen}
                logout={logout}
                refEl={profileMenuRef}
              />
            ) : (
              <Button
                size="sm"
                className="h-11 rounded-xl px-4 text-xs font-semibold"
                onClick={handleLogin}
              >
                Entrar
              </Button>
            )}
          </div>

          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-card text-foreground transition-colors hover:bg-surface-elevated lg:hidden"
            onClick={() => setIsMobileMenuOpen((value) => !value)}
            aria-label={isMobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeMenus}
              className="absolute inset-0 bg-slate-950/45 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={SPRING_SHEET}
              aria-label="Menu de navegação"
              className="relative z-10 flex h-full w-full flex-col border-l border-border bg-surface px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-20 shadow-2xl sm:max-w-sm"
            >
              <div className="mb-4 rounded-2xl border border-border bg-surface-card p-4">
                <p className="text-xs font-semibold text-primary">Catálogo 3D</p>
                <p className="mt-1 font-display text-lg font-bold text-foreground">
                  Peças prontas e sob encomenda
                </p>
                <Link
                  to="/catalogo"
                  onClick={closeMenus}
                  className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark"
                >
                  Ver catálogo e comprar
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="flex flex-1 flex-col gap-2 overflow-y-auto overscroll-contain pb-6">
                <ThemeToggle showLabel />

                <button
                  type="button"
                  onClick={() => {
                    closeMenus();
                    openCart();
                  }}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-border bg-surface-card px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
                >
                  <span className="flex items-center gap-3">
                    <ShoppingBag className="h-5 w-5 text-primary" />
                    Meu carrinho
                  </span>
                  {cartCount > 0 && (
                    <span className="rounded-full bg-primary px-2 py-0.5 font-mono text-xs font-bold text-white">
                      {cartCount}
                    </span>
                  )}
                </button>

                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={closeMenus}
                    className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-surface-card px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
                  >
                    <link.icon className="h-5 w-5 text-primary" />
                    {link.name}
                  </Link>
                ))}

                <Link
                  to="/catalogo"
                  onClick={closeMenus}
                  className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-surface-card px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
                >
                  <Folder className="h-5 w-5 text-primary" />
                  Todas as categorias
                </Link>

                {categoryTree.map((node) => (
                  <MobileCategoryItem
                    key={node.category.id}
                    node={node}
                    depth={0}
                    onClose={closeMenus}
                  />
                ))}

                {profile?.role === "ADMIN" && (
                  <>
                    <div className="my-2 h-px bg-border" />
                    <Link
                      to="/admin"
                      onClick={closeMenus}
                      className="flex min-h-12 items-center rounded-xl border border-border bg-surface-card px-4 py-3 text-sm font-semibold text-foreground hover:bg-surface-elevated"
                    >
                      Painel Admin
                    </Link>
                    <Link
                      to="/calculadora"
                      onClick={closeMenus}
                      className="flex min-h-12 items-center rounded-xl border border-border bg-surface-card px-4 py-3 text-sm font-semibold text-foreground hover:bg-surface-elevated"
                    >
                      Calculadora
                    </Link>
                  </>
                )}

                {user ? (
                  <>
                    <div className="my-2 h-px bg-border" />
                    <Link
                      to="/meus-pedidos"
                      onClick={closeMenus}
                      className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-surface-card px-4 py-3 text-sm font-semibold text-foreground hover:bg-surface-elevated"
                    >
                      <UserIcon className="h-5 w-5 text-primary" />
                      Meus Pedidos
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        closeMenus();
                      }}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 transition-colors hover:bg-red-500/15 dark:text-red-300"
                    >
                      <LogOut className="h-5 w-5" />
                      Sair da conta
                    </button>
                  </>
                ) : (
                  <Button
                    size="md"
                    className="mt-2 min-h-12 w-full rounded-xl"
                    onClick={() => {
                      closeMenus();
                      void handleLogin();
                    }}
                  >
                    Entrar com Google
                  </Button>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <CartSheet isOpen={isCartOpen} onClose={closeCart} />
      <div className="h-16" aria-hidden="true" />
    </>
  );
}

function NavPill({
  name,
  path,
  active,
  icon: Icon,
}: {
  name: string;
  path: string;
  active: boolean;
  icon?: LucideIcon;
}) {
  return (
    <Link
      to={path}
      className={`relative flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
        active ? "text-white" : "text-secondary hover:bg-surface-elevated hover:text-foreground"
      }`}
    >
      {active && (
        <motion.span
          layoutId="desktop-nav-pill"
          transition={SPRING_PILL}
          className="absolute inset-0 -z-0 rounded-xl bg-primary"
        />
      )}
      {Icon && <Icon className="relative z-10 h-4 w-4" />}
      <span className="relative z-10">{name}</span>
    </Link>
  );
}

function CatalogDropdownItem({
  node,
  depth,
  onClose,
}: {
  node: CategoryTreeNode;
  depth: number;
  onClose: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasChildren = node.children.length > 0;
  const slug = categoryNameToSlug(node.category.name);

  return (
    <div>
      <div
        className="flex items-center rounded-xl transition-colors hover:bg-surface-elevated"
        style={{ paddingLeft: `${Math.min(depth, 3) * 14}px` }}
      >
        <Link
          to={`/catalogo?categoria=${slug}`}
          onClick={onClose}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2 px-3 py-2 text-xs font-semibold text-secondary hover:text-foreground"
        >
          {expanded ? (
            <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
          ) : (
            <Folder className="h-4 w-4 shrink-0 text-dim" />
          )}
          <span className="truncate">{node.category.name}</span>
        </Link>
        {hasChildren && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={
              expanded ? `Recolher ${node.category.name}` : `Expandir ${node.category.name}`
            }
            onClick={() => setExpanded((v) => !v)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-dim transition-colors hover:bg-border hover:text-foreground"
          >
            <ChevronRight
              className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-90" : ""}`}
            />
          </button>
        )}
      </div>

      <AnimatePresence>
        {expanded && hasChildren && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="overflow-hidden"
          >
            {node.children.map((child) => (
              <CatalogDropdownItem
                key={child.category.id}
                node={child}
                depth={depth + 1}
                onClose={onClose}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MobileCategoryItem({
  node,
  depth,
  onClose,
}: {
  node: CategoryTreeNode;
  depth: number;
  onClose: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasChildren = node.children.length > 0;
  const slug = categoryNameToSlug(node.category.name);

  return (
    <div>
      <div
        className="flex min-h-11 items-center overflow-hidden rounded-xl border border-border bg-surface-card"
        style={{ marginLeft: `${Math.min(depth, 3) * 10}px` }}
      >
        <Link
          to={`/catalogo?categoria=${slug}`}
          onClick={onClose}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-sm font-medium text-secondary transition-colors hover:text-foreground"
        >
          {expanded ? (
            <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
          ) : (
            <Folder className="h-4 w-4 shrink-0 text-dim" />
          )}
          <span className="truncate">{node.category.name}</span>
        </Link>
        {hasChildren && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={
              expanded ? `Recolher ${node.category.name}` : `Expandir ${node.category.name}`
            }
            onClick={() => setExpanded((v) => !v)}
            className="flex h-11 w-11 shrink-0 items-center justify-center border-l border-border text-dim transition-colors hover:bg-surface-elevated hover:text-foreground"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
            />
          </button>
        )}
      </div>

      <AnimatePresence>
        {expanded && hasChildren && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="mt-1.5 space-y-1.5 overflow-hidden"
          >
            {node.children.map((child) => (
              <MobileCategoryItem
                key={child.category.id}
                node={child}
                depth={depth + 1}
                onClose={onClose}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProfileMenu({
  user,
  profileRole,
  isOpen,
  setIsOpen,
  logout,
  refEl,
}: {
  user: { displayName?: string | null; photoURL?: string | null; email?: string | null };
  profileRole: string;
  isOpen: boolean;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  logout: () => void;
  refEl: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div ref={refEl} className="relative flex items-center gap-2.5">
      <div className="hidden flex-col items-end sm:flex">
        <span className="max-w-[130px] truncate text-xs font-semibold text-foreground">
          {user.displayName || "Cliente"}
        </span>
        <span className="text-xs text-dim">
          {profileRole === "ADMIN" ? "Admin" : profileRole === "OPERATOR" ? "Operador" : "Conta"}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setIsOpen((value) => !value)}
        aria-label="Abrir menu da conta"
        aria-expanded={isOpen}
        className={`h-11 w-11 shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${
          isOpen ? "border-primary" : "border-border hover:border-border-strong"
        }`}
      >
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt="Foto de perfil"
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-primary/10 text-sm font-bold text-primary">
            {(user.displayName || user.email || "C")[0].toUpperCase()}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-full z-50 mt-2 w-60 origin-top-right"
          >
            <div className="rounded-2xl border border-border bg-surface-card p-2 shadow-xl">
              <div className="mb-1 border-b border-border px-3 py-2.5">
                <p className="truncate text-xs font-medium text-dim">{user.email}</p>
              </div>
              <Link
                to="/meus-pedidos"
                onClick={() => setIsOpen(false)}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
              >
                <UserIcon className="h-4 w-4 text-primary" />
                Meus Pedidos
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  setIsOpen(false);
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-500/10 dark:text-red-300"
              >
                <LogOut className="h-4 w-4" />
                Sair da conta
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
