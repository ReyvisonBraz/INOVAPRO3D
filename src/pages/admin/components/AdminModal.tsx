import { useEffect, useId, type ReactNode } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { useBodyScrollLock } from "../../../hooks/useBodyScrollLock";
import { SPRING_SHEET } from "../../../lib/motion";
import { cn } from "../../../lib/utils";

type AdminModalSize = "sm" | "md" | "lg" | "xl" | "2xl";

const SIZE_CLASSES: Record<AdminModalSize, string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-xl",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
  "2xl": "sm:max-w-6xl",
};

interface AdminModalProps {
  open?: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  description?: string;
  headerRight?: ReactNode;
  footer?: ReactNode;
  size?: AdminModalSize;
  zIndexClass?: string;
  bodyClassName?: string;
  dialogClassName?: string;
  closeLabel?: string;
  children: ReactNode;
}

/**
 * Sistema unificado de modais escuros do painel administrativo.
 * Mobile: bottom-sheet com cabeçalho/rodapé fixos opacos e safe-area.
 * Desktop: modal centralizado com rolagem contida no corpo.
 */
export function AdminModal({
  open = true,
  onClose,
  title,
  eyebrow,
  description,
  headerRight,
  footer,
  size = "lg",
  zIndexClass = "z-[120]",
  bodyClassName,
  dialogClassName,
  closeLabel = "Fechar modal",
  children,
}: AdminModalProps) {
  const titleId = useId();
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={cn(
        "admin-workspace dark fixed inset-0 flex items-end justify-center sm:items-center sm:p-5",
        zIndexClass,
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
      />

      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.985 }}
        transition={SPRING_SHEET}
        className={cn(
          "relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-b-0 border-white/12 bg-[#0d1119] text-slate-100 shadow-2xl sm:max-h-[90vh] sm:rounded-2xl sm:border-b",
          SIZE_CLASSES[size],
          dialogClassName,
        )}
      >
        {/* Drag handle mobile */}
        <div className="flex shrink-0 justify-center pt-2 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Sticky opaque header */}
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.08] bg-[#0d1119] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            {eyebrow && (
              <p className="text-xs font-semibold tracking-wide text-blue-300">{eyebrow}</p>
            )}
            <h2
              id={titleId}
              className="truncate text-base font-bold leading-tight text-white sm:text-lg"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-white/60">{description}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-white/70 transition hover:bg-white/[0.1] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Scrollable body */}
        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6",
            bodyClassName,
          )}
        >
          {children}
        </div>

        {/* Sticky opaque footer */}
        {footer && (
          <footer className="shrink-0 border-t border-white/[0.08] bg-[#0a0e15] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
            {footer}
          </footer>
        )}
      </motion.div>
    </div>
  );
}
