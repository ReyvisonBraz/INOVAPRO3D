import { motion } from "framer-motion";
import { Calculator, FileText, Menu, Package, TrendingUp } from "lucide-react";
import { SPRING_PILL } from "../../../lib/motion";
import { cn } from "../../../lib/utils";
import type { AdminTabId } from "../adminConfig";

interface AdminMobileDockProps {
  activeTab: AdminTabId;
  ordersBadge?: number;
  quotesBadge?: number;
  isMenuOpen: boolean;
  onSelectTab: (tab: AdminTabId) => void;
  onOpenCalculator: () => void;
  onOpenMenu: () => void;
}

/**
 * Barra inferior fixa exclusiva para mobile/tablet (< lg) no painel administrativo.
 * Mantém acesso rápido às 4 áreas mais usadas no chão de fábrica e ao menu completo.
 */
export function AdminMobileDock({
  activeTab,
  ordersBadge = 0,
  quotesBadge = 0,
  isMenuOpen,
  onSelectTab,
  onOpenCalculator,
  onOpenMenu,
}: AdminMobileDockProps) {
  const items = [
    {
      id: "overview",
      label: "Painel",
      icon: TrendingUp,
      active: activeTab === "overview" && !isMenuOpen,
      badge: 0,
      onClick: () => onSelectTab("overview"),
    },
    {
      id: "orders",
      label: "Pedidos",
      icon: Package,
      active: activeTab === "orders" && !isMenuOpen,
      badge: ordersBadge,
      onClick: () => onSelectTab("orders"),
    },
    {
      id: "quotes",
      label: "Orçamentos",
      icon: FileText,
      active: activeTab === "quotes" && !isMenuOpen,
      badge: quotesBadge,
      onClick: () => onSelectTab("quotes"),
    },
    {
      id: "calculator",
      label: "Calcular",
      icon: Calculator,
      active: false,
      badge: 0,
      onClick: onOpenCalculator,
    },
    {
      id: "menu",
      label: "Menu",
      icon: Menu,
      active:
        isMenuOpen ||
        (activeTab !== "overview" && activeTab !== "orders" && activeTab !== "quotes"),
      badge: 0,
      onClick: onOpenMenu,
    },
  ] as const;

  return (
    <nav
      aria-label="Navegação rápida do painel"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0b0f17] pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid h-16 max-w-xl grid-cols-5 items-center px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors",
                item.active ? "text-blue-200" : "text-white/60 active:text-white",
              )}
            >
              {item.active && (
                <motion.span
                  layoutId="admin-mobile-dock-pill"
                  transition={SPRING_PILL}
                  className="absolute inset-x-1.5 inset-y-1 rounded-xl border border-blue-400/25 bg-blue-500/15"
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                <Icon className="h-5 w-5" />
                {item.badge > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-bold leading-4 text-white tabular-nums">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </span>
              <span className="relative z-10 max-w-full truncate px-0.5 leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
