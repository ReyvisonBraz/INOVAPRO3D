import { ShoppingBag, Trash2, ArrowRight, Minus, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useCart } from "../../contexts/CartContext";
import { Button } from "../ui/Button";
import { ResponsiveSheet } from "../ui/ResponsiveSheet";
import { formatBRL as brl } from "../../lib/pricing";

interface CartSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CartSheet({ isOpen, onClose }: CartSheetProps) {
  const { items, removeItem, updateQuantity, total, totalItems } = useCart();
  const navigate = useNavigate();

  return (
    <ResponsiveSheet
      open={isOpen}
      onClose={onClose}
      desktopVariant="right-drawer"
      zIndexClass="z-[110]"
      title={totalItems > 0 ? `Carrinho (${totalItems})` : "Carrinho"}
      subtitle={totalItems > 0 ? "Revise quantidades antes de finalizar" : undefined}
      icon={<ShoppingBag className="h-5 w-5" />}
      closeLabel="Fechar carrinho"
      bodyClassName="space-y-3 p-4"
      footer={
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-dim">
              Subtotal
            </span>
            <span className="font-mono text-2xl font-bold text-foreground">{brl(total)}</span>
          </div>
          <p className="text-xs leading-relaxed text-dim">
            Desconto no Pix e condições de entrega são confirmados no checkout.
          </p>
          <Button
            className="min-h-12 w-full gap-2 rounded-xl text-sm font-semibold"
            disabled={items.length === 0}
            onClick={() => {
              onClose();
              navigate("/checkout");
            }}
          >
            Finalizar pedido
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      }
    >
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-elevated">
            <ShoppingBag className="h-6 w-6 text-dim" />
          </div>
          <p className="text-sm font-semibold text-foreground">Seu carrinho está vazio</p>
          <p className="mt-1.5 max-w-[240px] text-xs leading-relaxed text-dim">
            Escolha uma peça no catálogo para começar seu pedido.
          </p>
        </div>
      ) : (
        items.map((item) => {
          const colorHex =
            typeof item.options?.colorHex === "string" ? item.options.colorHex : null;
          const materialLabel =
            typeof item.options?.material === "string" ? item.options.material : null;
          return (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="flex gap-3 rounded-2xl border border-border bg-surface p-3"
            >
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-elevated">
                {item.image ? (
                  <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <ShoppingBag className="h-5 w-5 text-dim" />
                  </div>
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                      {item.name}
                    </p>
                    {materialLabel && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-dim">
                        {colorHex && (
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-border-strong"
                            style={{ backgroundColor: colorHex }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{materialLabel}</span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remover ${item.name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-dim transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center rounded-xl border border-border bg-surface-card p-0.5">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, -1)}
                      aria-label="Diminuir quantidade"
                      disabled={item.quantity <= 1}
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-surface-elevated hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-7 text-center font-mono text-sm font-bold text-foreground">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, +1)}
                      aria-label="Aumentar quantidade"
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-surface-elevated hover:text-foreground"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="text-right">
                    {item.quantity > 1 && (
                      <p className="font-mono text-xs text-dim">
                        {item.quantity} × {brl(item.price)}
                      </p>
                    )}
                    <p className="font-mono text-sm font-bold leading-none text-primary">
                      {brl(item.price * item.quantity)}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })
      )}
    </ResponsiveSheet>
  );
}
