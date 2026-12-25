import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MapPin, MessageCircle, Truck, X } from "lucide-react";
import { waLink } from "../../lib/config";

interface LocationModalProps {
  open: boolean;
  onClose: () => void;
}

export function LocationModal({ open, onClose }: LocationModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-surface-card p-6 text-foreground shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="location-modal-title"
                    className="font-display text-lg font-bold text-foreground"
                  >
                    Santa Maria do Pará — PA
                  </h2>
                  <p className="text-xs font-medium text-dim">Inova Pro 3D · Produção própria</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar janela de localização"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-dim transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-border bg-surface-elevated p-4">
              <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                Localização detalhada em breve
              </span>
              <p className="mt-3 text-sm leading-relaxed text-secondary">
                Atendemos localmente em Santa Maria do Pará com retirada combinada e enviamos para
                todo o Brasil via Correios. O endereço completo de atendimento presencial será
                publicado aqui em breve.
              </p>
            </div>

            <div className="mt-4 flex items-center gap-2.5 text-xs font-medium text-dim">
              <Truck className="h-4 w-4 shrink-0 text-primary" />
              <span>Entrega local combinada e despacho nacional com código de rastreamento.</span>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <a
                href={waLink(
                  "Olá INOVAPRO3D! Gostaria de combinar atendimento ou retirada em Santa Maria do Pará.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-buy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-buy-dark"
              >
                <MessageCircle className="h-4 w-4" />
                Combinar pelo WhatsApp
              </a>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-strong bg-surface-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
              >
                Fechar
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
