import { useEffect, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { SPRING_SHEET } from "../../lib/motion";
import { cn } from "../../lib/utils";

interface ResponsiveSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  icon?: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
  desktopVariant?: "dialog" | "right-drawer";
  zIndexClass?: string;
  bodyClassName?: string;
  children: ReactNode;
  closeLabel?: string;
  titleId?: string;
}

export function ResponsiveSheet({
  open,
  onClose,
  title,
  subtitle,
  eyebrow,
  icon,
  footer,
  maxWidth = "sm:max-w-md",
  desktopVariant = "dialog",
  zIndexClass = "z-[130]",
  bodyClassName,
  children,
  closeLabel = "Fechar janela",
  titleId,
}: ResponsiveSheetProps) {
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

  const isDrawer = desktopVariant === "right-drawer";

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            "fixed inset-0 flex",
            isDrawer
              ? "items-end sm:items-stretch sm:justify-end"
              : "items-end justify-center sm:items-center sm:p-4",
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
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
          />

          <motion.div
            initial={isDrawer ? { y: 40, opacity: 0.9 } : { y: 36, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, x: 0, opacity: 1, scale: 1 }}
            exit={isDrawer ? { y: 40, opacity: 0 } : { y: 28, opacity: 0, scale: 0.98 }}
            transition={SPRING_SHEET}
            className={cn(
              "relative z-10 flex w-full flex-col overflow-hidden border border-border bg-surface-card text-foreground shadow-2xl",
              isDrawer
                ? "max-h-[90dvh] rounded-t-3xl border-b-0 sm:h-full sm:max-h-none sm:max-w-md sm:rounded-none sm:rounded-l-2xl sm:border-b sm:border-r-0"
                : cn("max-h-[90dvh] rounded-t-3xl border-b-0 sm:rounded-3xl sm:border-b", maxWidth),
            )}
          >
            {/* Mobile grab handle */}
            <div className="flex shrink-0 justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <div className="h-1.5 w-10 rounded-full bg-border-strong" />
            </div>

            {/* Sticky opaque header */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-surface-card px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                {icon && (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  {eyebrow && (
                    <p className="text-xs font-semibold tracking-wide text-primary">{eyebrow}</p>
                  )}
                  <h2
                    id={titleId}
                    className="truncate font-display text-lg font-bold leading-tight text-foreground"
                  >
                    {title}
                  </h2>
                  {subtitle && <p className="mt-0.5 text-xs font-medium text-dim">{subtitle}</p>}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-dim transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable body */}
            <div
              className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain p-5", bodyClassName)}
            >
              {children}
            </div>

            {/* Sticky opaque footer */}
            {footer && (
              <div className="shrink-0 border-t border-border bg-surface-card px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
