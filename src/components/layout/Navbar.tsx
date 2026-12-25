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
import {
  buildCategoryTree,
  categoryNameToSlug,
  type CategoryTreeNode,
} from "../../lib/categoryTree";
import { useFirestoreCollection } from "../../hooks/useFirestoreCollection";
import type { Category } from "../../types/domain";

export function Navbar() {
  const { user, profile, loginWithGoogle, logout, updateProfile } = useAuth();
  const { items } = useCart();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const catalogRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const shouldShowPhoneOnboarding = Boolean(user && profile && !profile.phone && !isDismissed);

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
        setIsMobileMenuOpen(false);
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
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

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

  const handleSavePhone = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!phoneInput.trim()) return;
    setIsSavingPhone(true);
    try {
      await updateProfile({ phone: phoneInput.trim() });
      setIsDismissed(true);
    } catch (err) {
      console.error("Failed to save phone number:", err);
    } finally {
      setIsSavingPhone(false);
    }
  };

  const closeMenus = () => {
    setIsMobileMenuOpen(false);
    setIsCatalogOpen(false);
    setIsProfileMenuOpen(false);
  };

  return (
    <>
      <nav
        aria-label="Navegação principal"
        className={`fixed left-0 right-0 top-0 z-50 flex h-16 items-center justify-between gap-2 px-4 transition-all duration-200 sm:px-6 lg:px-8 ${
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
            wordmarkClassName="text-base sm:text-lg"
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
                  ? "bg-primary text-white"
                  : "text-secondary hover:bg-surface-elevated hover:text-foreground"
              }`}
            >
              <Folder className="h-4 w-4" />
              Catálogo
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${isCatalogOpen ? "rotate-180" : ""}`}
              />
            </button>

            <AnimatePresence>
              {isCatalogOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className="absolute left-1/2 top-full mt-2 w-64 -translate-x-1/2 origin-top"
                >
                  <div className="max-h-[60vh] overflow-y-auto rounded-2xl border border-border bg-surface-card p-2 shadow-xl">
                    <Link
                      to="/catalogo"
                      onClick={() => setIsCatalogOpen(false)}
                      className="mb-1 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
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

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle className="hidden sm:inline-flex" />

          <PushBell />

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-card text-foreground transition-colors hover:border-border-strong hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-label={`Abrir carrinho${cartCount > 0 ? ` (${cartCount} ${cartCount === 1 ? "item" : "itens"})` : ""}`}
          >
            <ShoppingBag className="h-5 w-5" />
            <AnimatePresence>
              {cartCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-white"
                >
                  {cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          <div className="hidden h-7 w-px bg-border sm:block" aria-hidden="true" />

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
              className="hidden h-11 rounded-xl px-4 text-xs font-semibold sm:inline-flex"
              onClick={handleLogin}
            >
              Entrar
            </Button>
          )}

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
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 flex flex-col bg-surface px-4 pb-6 pt-20 lg:hidden"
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

            <div className="flex flex-1 flex-col gap-2 overflow-y-auto pb-6">
              <ThemeToggle showLabel />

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
          </motion.div>
        )}
      </AnimatePresence>

      <CartSheet isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
      <div className="h-16" aria-hidden="true" />

      <AnimatePresence>
        {shouldShowPhoneOnboarding && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="relative z-40 w-full border-b border-border bg-surface-elevated"
          >
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-3 sm:flex-row sm:px-6 lg:px-8">
              <p className="text-xs font-medium leading-relaxed text-secondary">
                Cadastre seu WhatsApp para receber atualizações sobre seus pedidos.
              </p>
              <form
                onSubmit={handleSavePhone}
                className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto"
              >
                <input
                  type="tel"
                  placeholder="(00) 99999-9999"
                  aria-label="WhatsApp"
                  value={phoneInput}
                  onChange={(event) => setPhoneInput(event.target.value)}
                  disabled={isSavingPhone}
                  className="min-h-11 w-full rounded-xl border border-border-strong bg-surface-card px-3.5 py-2 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary sm:w-48"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSavingPhone}
                  className="min-h-11 shrink-0 rounded-xl px-4 text-xs font-semibold"
                >
                  {isSavingPhone ? "Salvando..." : "Salvar"}
                </Button>
                <button
                  type="button"
                  onClick={() => setIsDismissed(true)}
                  className="min-h-11 shrink-0 px-2 text-xs font-medium text-dim transition-colors hover:text-foreground"
                >
                  Agora não
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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
        active
          ? "bg-primary text-white"
          : "text-secondary hover:bg-surface-elevated hover:text-foreground"
      }`}
    >
      {Icon && <Icon className="h-4 w-4" />}
      {name}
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
      <Link
        to={`/catalogo?categoria=${slug}`}
        onClick={onClose}
        className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-secondary transition-colors hover:bg-surface-elevated hover:text-foreground"
        style={{ paddingLeft: `${12 + depth * 16}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={
              expanded ? `Recolher ${node.category.name}` : `Expandir ${node.category.name}`
            }
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className="rounded p-0.5 transition-colors hover:bg-border"
          >
            {expanded ? (
              <FolderOpen className="h-4 w-4 text-primary" />
            ) : (
              <Folder className="h-4 w-4 text-dim" />
            )}
          </button>
        ) : (
          <Folder className="h-4 w-4 text-dim" />
        )}
        <span className="flex-1 truncate">{node.category.name}</span>
        {hasChildren && (
          <ChevronRight
            className={`h-3.5 w-3.5 text-dim transition-transform ${expanded ? "rotate-90" : ""}`}
          />
        )}
      </Link>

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
      <Link
        to={`/catalogo?categoria=${slug}`}
        onClick={onClose}
        className="flex min-h-11 items-center gap-3 rounded-xl border border-border bg-surface-card px-4 py-2.5 text-sm font-medium text-secondary transition-colors hover:text-foreground"
        style={{ marginLeft: `${depth * 12}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={
              expanded ? `Recolher ${node.category.name}` : `Expandir ${node.category.name}`
            }
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className="p-1"
          >
            {expanded ? (
              <FolderOpen className="h-4 w-4 text-primary" />
            ) : (
              <Folder className="h-4 w-4 text-dim" />
            )}
          </button>
        ) : (
          <Folder className="h-4 w-4 text-dim" />
        )}
        <span className="flex-1 truncate">{node.category.name}</span>
        {hasChildren && (
          <ChevronDown
            className={`h-4 w-4 text-dim transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        )}
      </Link>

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
