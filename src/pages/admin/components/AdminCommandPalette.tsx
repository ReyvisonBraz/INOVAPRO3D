import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Calculator, FilePlus2, PackagePlus, Search, Sparkles, X } from "lucide-react";
import { ADMIN_MENU_ITEMS, type AdminTabId } from "../adminConfig";

interface CommandAction {
  id: string;
  label: string;
  group: string;
  hint: string;
  keywords: string;
  run: () => void;
  icon: "calc" | "order" | "quote" | "product" | "tab";
}

interface AdminCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectTab: (tab: AdminTabId) => void;
  onOpenCalculator: (calcMode: "QUICK" | "FULL") => void;
  onNewOrder: () => void;
  onNewQuote: () => void;
  onNewProduct: () => void;
}

export function AdminCommandPalette({
  open,
  onClose,
  onSelectTab,
  onOpenCalculator,
  onNewOrder,
  onNewQuote,
  onNewProduct,
}: AdminCommandPaletteProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const actions = useMemo<CommandAction[]>(() => {
    const quick: CommandAction[] = [
      {
        id: "quick-calc-simple",
        label: "Calculadora Simples / Expressa",
        group: "Ações rápidas",
        hint: "Filamento + máquina + lucro",
        keywords: "calculadora simples rapida expressa preco custo",
        icon: "calc",
        run: () => onOpenCalculator("QUICK"),
      },
      {
        id: "quick-calc-full",
        label: "Calculadora Completa / Anti-Prejuízo",
        group: "Ações rápidas",
        hint: "Multi-bandeja, AMS e cenários",
        keywords: "calculadora completa anti prejuizo ams bambu bandeja",
        icon: "calc",
        run: () => onOpenCalculator("FULL"),
      },
      {
        id: "quick-new-order",
        label: "Novo pedido manual",
        group: "Ações rápidas",
        hint: "Criar venda direta",
        keywords: "novo pedido venda manual criar",
        icon: "order",
        run: onNewOrder,
      },
      {
        id: "quick-new-quote",
        label: "Novo orçamento manual",
        group: "Ações rápidas",
        hint: "Gerar proposta comercial",
        keywords: "novo orcamento proposta manual criar",
        icon: "quote",
        run: onNewQuote,
      },
      {
        id: "quick-new-product",
        label: "Novo produto no catálogo",
        group: "Ações rápidas",
        hint: "Abrir aba Catálogo",
        keywords: "novo produto catalogo loja criar",
        icon: "product",
        run: onNewProduct,
      },
    ];

    const tabs: CommandAction[] = ADMIN_MENU_ITEMS.map((item) => ({
      id: `tab-${item.id}`,
      label: item.name,
      group: "Módulos do painel",
      hint: "Ir para módulo",
      keywords: `${item.name} ${item.id}`.toLowerCase(),
      icon: "tab",
      run: () => onSelectTab(item.id),
    }));

    return [...quick, ...tabs];
  }, [onNewOrder, onNewProduct, onNewQuote, onOpenCalculator, onSelectTab]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return actions;
    return actions.filter(
      (action) =>
        action.label.toLowerCase().includes(normalized) ||
        action.hint.toLowerCase().includes(normalized) ||
        action.keywords.includes(normalized),
    );
  }, [actions, query]);

  if (!open) return null;

  const renderIcon = (icon: CommandAction["icon"]) => {
    switch (icon) {
      case "calc":
        return <Calculator className="h-4 w-4 text-blue-300" />;
      case "order":
        return <PackagePlus className="h-4 w-4 text-emerald-300" />;
      case "quote":
        return <FilePlus2 className="h-4 w-4 text-cyan-300" />;
      case "product":
        return <Sparkles className="h-4 w-4 text-amber-300" />;
      default:
        return <ArrowRight className="h-3.5 w-3.5 text-white/50" />;
    }
  };

  const groups = Array.from(new Set(filtered.map((item) => item.group)));

  return (
    <div
      className="fixed inset-0 z-[140] flex items-start justify-center bg-black/75 p-4 pt-16 backdrop-blur-md sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Paleta de comandos do painel"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/12 bg-[#0f131b] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-white/50" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ir para módulo ou executar ação..."
            className="w-full border-0 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar paleta"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/50 transition hover:bg-white/[0.07] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {groups.map((group) => (
            <div key={group} className="mb-2 last:mb-0">
              <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                {group}
              </p>
              <div className="space-y-0.5">
                {filtered
                  .filter((item) => item.group === group)
                  .map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => {
                        action.run();
                        setQuery("");
                        onClose();
                      }}
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-white/[0.07]"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03]">
                        {renderIcon(action.icon)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-white">
                          {action.label}
                        </span>
                        <span className="block truncate text-[11px] text-white/50">
                          {action.hint}
                        </span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-white/30" />
                    </button>
                  ))}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="py-10 text-center text-xs text-white/45">
              Nenhum comando encontrado para "{query}".
            </p>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-white/[0.07] bg-black/20 px-4 py-2 text-[11px] text-white/45">
          <span>Use Ctrl+K / Cmd+K para abrir rapidamente</span>
          <span>ESC para fechar</span>
        </div>
      </div>
    </div>
  );
}
