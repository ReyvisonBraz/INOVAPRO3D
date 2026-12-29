import { motion } from "framer-motion";
import { Home, LayoutGrid, Package, ShoppingCart, User } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useCart } from "../../contexts/CartContext";
import { SPRING_PILL, SPRING_TACTILE } from "../../lib/motion";
import { cn } from "../../lib/utils";

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const { user, loginWithGoogle } = useAuth();
  const { totalItems, openCart } = useCart();

  // Ocultar em rotas internas ou fluxos com barra fixa própria de compra/pagamento
  const hidden =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/calculadora") ||
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/produto/");

  if (hidden) return null;

  const isHome = pathname === "/";
  const isCatalog = pathname.startsWith("/catalogo");
  const isOrders = pathname.startsWith("/meus-pedidos");

  const tabs = [
    { id: "home", label: "Início", to: "/", active: isHome, icon: Home },
    { id: "catalog", label: "Catálogo", to: "/catalogo", active: isCatalog, icon: LayoutGrid },
  ] as const;

  return (
    <nav
      aria-label="Navegação rápida mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface-card pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(15,23,42,0.06)] md:hidden"
    >
      <div className="grid h-16 grid-cols-4 items-center px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              to={tab.to}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary",
                tab.active ? "text-primary" : "text-dim hover:text-foreground",
              )}
            >
              {tab.active && (
                <motion.span
                  layoutId="mobile-bottom-nav-pill"
                  transition={SPRING_PILL}
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-primary"
                />
              )}
              <span
                className={cn(
                  "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                  tab.active && "bg-primary/10",
                )}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="truncate">{tab.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={openCart}
          aria-label={`Abrir carrinho com ${totalItems} item(ns)`}
          className="relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold text-dim transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
        >
          <span className="relative flex h-7 w-10 items-center justify-center rounded-full">
            <ShoppingCart className="h-5 w-5" />
            {totalItems > 0 && (
              <motion.span
                key={totalItems}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={SPRING_TACTILE}
                className="absolute -right-0.5 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-bold text-white"
              >
                {totalItems > 99 ? "99+" : totalItems}
              </motion.span>
            )}
          </span>
          <span className="truncate">Carrinho</span>
        </button>

        {user ? (
          <Link
            to="/meus-pedidos"
            aria-current={isOrders ? "page" : undefined}
            className={cn(
              "relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary",
              isOrders ? "text-primary" : "text-dim hover:text-foreground",
            )}
          >
            {isOrders && (
              <motion.span
                layoutId="mobile-bottom-nav-pill"
                transition={SPRING_PILL}
                className="absolute top-0 h-0.5 w-8 rounded-full bg-primary"
              />
            )}
            <span
              className={cn(
                "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                isOrders && "bg-primary/10",
              )}
            >
              <Package className="h-5 w-5" />
            </span>
            <span className="truncate">Pedidos</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => void loginWithGoogle()}
            className="relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold text-dim transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
          >
            <span className="flex h-7 w-10 items-center justify-center rounded-full">
              <User className="h-5 w-5" />
            </span>
            <span className="truncate">Entrar</span>
          </button>
        )}
      </div>
    </nav>
  );
}
