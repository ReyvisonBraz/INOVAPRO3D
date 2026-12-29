import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Cookie } from "lucide-react";
import { getConsent, setConsent } from "../lib/consent";
import { analyticsConfigured, initAnalytics, trackPageView } from "../lib/analytics";
import { useOnboarding } from "../contexts/OnboardingContext";

/**
 * Banner de consentimento (LGPD). Faz parte da fila de onboarding: só aparece
 * quando é o passo "cookies" e ainda não há decisão salva. Só após "Aceitar" os
 * scripts de analytics/marketing são carregados. "Rejeitar" mantém tudo desligado.
 */
export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const location = useLocation();
  const { activeStep, advance } = useOnboarding();

  useEffect(() => {
    if (activeStep !== "cookies") return;
    if (location.pathname.startsWith("/admin")) {
      setVisible(false);
      advance();
      return;
    }
    if (getConsent() === null) setVisible(true);
    else advance(); // decisão já tomada → pula para o próximo aviso
  }, [activeStep, advance, location.pathname]);

  const accept = () => {
    setConsent("accepted");
    setVisible(false);
    initAnalytics();
    trackPageView(location.pathname + location.search);
    advance();
  };

  const reject = () => {
    setConsent("rejected");
    setVisible(false);
    advance();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[70] mx-auto max-w-2xl rounded-2xl border border-border bg-surface-card p-4 text-foreground shadow-2xl md:bottom-4 sm:p-5"
          role="dialog"
          aria-label="Aviso de cookies"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <Cookie className="h-4 w-4" />
              </div>
              <p className="text-xs leading-relaxed text-secondary">
                Usamos cookies para melhorar sua experiência e entender como o site é usado. Você
                pode aceitar ou recusar.{" "}
                <Link
                  to="/conhecimento#privacidade"
                  className="font-semibold text-primary hover:underline"
                >
                  Política de Privacidade
                </Link>
                .
              </p>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:ml-auto sm:flex">
              <button
                type="button"
                onClick={reject}
                className="min-h-11 rounded-xl border border-border-strong bg-surface-card px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated"
              >
                Recusar
              </button>
              <button
                type="button"
                onClick={accept}
                className="min-h-11 rounded-xl bg-primary px-5 text-xs font-semibold text-white transition-colors hover:bg-primary-dark"
              >
                {analyticsConfigured() ? "Aceitar" : "Entendi"}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
