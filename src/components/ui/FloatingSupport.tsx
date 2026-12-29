import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, HelpCircle, Mail, MessageCircle, X } from "lucide-react";
import { CONTACT, waLink } from "../../lib/config";
import { SocialLinks } from "./SocialLinks";

export default function FloatingSupport() {
  const [isOpen, setIsOpen] = useState(false);
  const { pathname } = useLocation();
  const isCheckout = pathname.startsWith("/checkout");
  const isProduct = pathname.startsWith("/produto/");
  const isCalculator = pathname.startsWith("/calculadora");

  if (isCalculator) return null;

  return (
    <div
      className={`fixed right-4 z-[60] transition-all duration-200 ${
        isCheckout
          ? "hidden md:block md:bottom-6"
          : isProduct
            ? "bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-6"
            : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6"
      }`}
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.16 }}
            className="absolute bottom-14 right-0 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-surface-card p-5 text-foreground shadow-2xl"
          >
            <div className="absolute left-0 top-0 h-1 w-full bg-primary" />
            <h4 className="mb-4 font-display text-sm font-bold text-foreground">
              Central de Atendimento
            </h4>

            <div className="space-y-2.5">
              <a
                href={waLink("Olá INOVAPRO3D!")}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-h-11 items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2.5 transition-colors hover:border-buy/40 hover:bg-buy/5"
              >
                <div className="flex items-center gap-3">
                  <MessageCircle className="h-4 w-4 text-buy" />
                  <span className="text-sm font-medium text-foreground">WhatsApp direto</span>
                </div>
                <ArrowUpRight className="h-4 w-4 text-dim group-hover:text-buy" />
              </a>

              <a
                href={`mailto:${CONTACT.email}`}
                className="group flex min-h-11 items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2.5 transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium text-foreground">E-mail de suporte</span>
                </div>
                <ArrowUpRight className="h-4 w-4 text-dim group-hover:text-foreground" />
              </a>

              <Link
                to="/conhecimento#faq"
                onClick={() => setIsOpen(false)}
                className="group flex min-h-11 items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2.5 transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <div className="flex items-center gap-3">
                  <HelpCircle className="h-4 w-4 text-dim" />
                  <span className="text-sm font-medium text-foreground">FAQ / Ajuda</span>
                </div>
                <ArrowUpRight className="h-4 w-4 text-dim group-hover:text-foreground" />
              </Link>
            </div>

            <div className="mt-4 border-t border-border pt-4">
              <p className="mb-2.5 text-xs font-medium text-dim">Siga a gente</p>
              <SocialLinks showWhatsapp={false} itemClassName="h-11 w-11" iconClassName="h-4 w-4" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileTap={{ scale: 0.94 }}
        type="button"
        aria-label={isOpen ? "Fechar central de atendimento" : "Abrir central de atendimento"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((v) => !v)}
        className={`flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          isOpen
            ? "border-border-strong bg-surface-card text-foreground"
            : "border-primary bg-primary text-white hover:bg-primary-dark"
        }`}
      >
        {isOpen ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
      </motion.button>
    </div>
  );
}
