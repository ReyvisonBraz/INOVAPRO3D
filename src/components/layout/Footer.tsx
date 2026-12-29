import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2, Loader2, Mail, MapPin, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "../brand/BrandLogo";
import { SocialLinks } from "../ui/SocialLinks";
import { CONTACT, waLink } from "../../lib/config";

export function Footer() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || trimmed.length > 254 || !/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(trimmed)) {
      toast.error("Informe um e-mail válido.");
      return;
    }
    setSubmitting(true);
    try {
      const [{ doc, setDoc, serverTimestamp }, { db }] = await Promise.all([
        import("firebase/firestore"),
        import("../../services/firebase"),
      ]);
      await setDoc(doc(db, "newsletter", trimmed), {
        email: trimmed,
        createdAt: serverTimestamp(),
      });
      setSubscribed(true);
      setEmail("");
      toast.success("Inscrito com sucesso!", {
        description: "Você receberá nossas novidades em breve.",
      });
    } catch (err) {
      if ((err as { code?: string } | null)?.code === "permission-denied") {
        setSubscribed(true);
        toast.info("Esse e-mail já está inscrito!");
      } else {
        toast.error("Não foi possível concluir. Tente novamente.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="mt-20 border-t border-border bg-surface-card px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-12 sm:px-6 sm:pt-16 md:pb-8 lg:px-8">
      <div className="mx-auto w-full max-w-7xl">
        <div className="mb-12 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-12 lg:gap-10">
          {/* Brand */}
          <div className="space-y-5 lg:col-span-4">
            <Link to="/" className="group inline-flex items-center">
              <BrandLogo markClassName="h-9 w-9" wordmarkClassName="text-xl" />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-secondary">
              Impressão 3D sob encomenda e catálogo pronto com acabamento de precisão. Produção
              própria em Santa Maria do Pará — PA e envio para todo o Brasil.
            </p>
            <p className="inline-flex items-center gap-2 text-xs font-medium text-dim">
              <MapPin className="h-4 w-4 text-primary" />
              Santa Maria do Pará — PA · Localização detalhada em breve
            </p>

            {/* Newsletter */}
            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-dim">
                Receba novidades
              </p>
              {subscribed ? (
                <div className="flex items-center gap-2 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Inscrito! Avisaremos quando houver novidades.</span>
                </div>
              ) : (
                <form onSubmit={handleNewsletter} className="flex gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Seu e-mail"
                    aria-label="E-mail para novidades"
                    className="min-h-11 flex-1 rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enviar"}
                  </button>
                </form>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <SocialLinks iconClassName="h-4 w-4" />
              <a
                href={`mailto:${CONTACT.email}`}
                aria-label="E-mail"
                title="E-mail"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-secondary transition-colors hover:border-border-strong hover:bg-surface-elevated hover:text-foreground"
              >
                <Mail className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Navigation */}
          <div className="space-y-4 lg:col-span-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-dim">Loja</h2>
            <ul className="space-y-3">
              <FooterLink to="/">Início</FooterLink>
              <FooterLink to="/catalogo">Catálogo 3D</FooterLink>
              <FooterLink to="/meus-pedidos">Meus Pedidos</FooterLink>
              <li>
                <a
                  href={waLink("Olá INOVAPRO3D! Quero solicitar um orçamento de impressão 3D.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-secondary transition-colors hover:text-primary"
                >
                  Solicitar orçamento
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-4 lg:col-span-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-dim">Informações</h2>
            <ul className="space-y-3">
              <FooterLink to="/sobre">Sobre nós</FooterLink>
              <FooterLink to="/conhecimento">Como funciona</FooterLink>
              <FooterLink to="/conhecimento#faq">Perguntas frequentes</FooterLink>
              <FooterLink to="/conhecimento#privacidade">Privacidade</FooterLink>
            </ul>
          </div>

          {/* Atendimento */}
          <div className="space-y-4 lg:col-span-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-dim">Atendimento</h2>
            <div className="space-y-3 rounded-2xl border border-border bg-surface p-5">
              <p className="text-xs font-medium text-secondary">
                Fale direto com quem produz suas peças — prazos reais e suporte pelo WhatsApp.
              </p>

              <a
                href={waLink("Olá INOVAPRO3D! Preciso de ajuda.")}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-h-11 items-center justify-between rounded-xl border border-border bg-surface-card px-3.5 py-2.5 transition-colors hover:border-buy/40 hover:bg-buy/5"
              >
                <div className="flex items-center gap-3">
                  <MessageCircle className="h-4 w-4 text-buy" />
                  <span className="text-sm font-semibold text-foreground">WhatsApp direto</span>
                </div>
                <ArrowUpRight className="h-4 w-4 text-dim transition-colors group-hover:text-buy" />
              </a>

              <a
                href={`mailto:${CONTACT.email}`}
                className="group flex min-h-11 items-center justify-between rounded-xl border border-border bg-surface-card px-3.5 py-2.5 transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Mail className="h-4 w-4 shrink-0 text-primary" />
                  <span className="truncate text-sm font-medium text-foreground">
                    {CONTACT.email}
                  </span>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-dim transition-colors group-hover:text-foreground" />
              </a>

              <Link
                to="/conhecimento#faq"
                className="group flex min-h-11 items-center justify-between rounded-xl border border-border bg-surface-card px-3.5 py-2.5 transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <span className="text-sm font-medium text-foreground">Central de Ajuda / FAQ</span>
                <ArrowUpRight className="h-4 w-4 text-dim transition-colors group-hover:text-foreground" />
              </Link>
            </div>
          </div>
        </div>

        {/* Legal Strip */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-border pt-6 md:flex-row">
          <p className="text-xs font-medium text-dim">
            © {new Date().getFullYear()} INOVA PRO 3D · Santa Maria do Pará — PA
          </p>
          <div className="flex flex-wrap justify-center gap-6 text-xs font-medium text-secondary">
            <Link to="/conhecimento#privacidade" className="transition-colors hover:text-primary">
              Política de Privacidade
            </Link>
            <Link to="/conhecimento#termos" className="transition-colors hover:text-primary">
              Termos de Uso
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <li>
      <Link
        to={to}
        className="text-sm font-medium text-secondary transition-colors hover:text-primary"
      >
        {children}
      </Link>
    </li>
  );
}
