import React, { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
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
    <footer className="mt-16 border-t border-border bg-surface-card px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-10 sm:px-6 sm:pt-12 md:pb-8 lg:px-8">
      <div className="mx-auto w-full max-w-7xl">
        <div className="mb-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-12 lg:gap-10">
          {/* Marca */}
          <div className="space-y-4 lg:col-span-4">
            <Link to="/" className="group inline-flex items-center">
              <BrandLogo markClassName="h-8 w-8" wordmarkClassName="text-lg" />
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-secondary">
              Impressão 3D em Santa Maria do Pará, PA. Envio para todo o Brasil.
            </p>
            <SocialLinks iconClassName="h-4 w-4" />
          </div>

          {/* Loja */}
          <div className="space-y-3 lg:col-span-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-dim">Loja</h2>
            <ul className="space-y-2.5">
              <FooterLink to="/">Início</FooterLink>
              <FooterLink to="/catalogo">Catálogo</FooterLink>
              <FooterLink to="/meus-pedidos">Meus pedidos</FooterLink>
              <li>
                <a
                  href={waLink("Olá INOVAPRO3D! Quero pedir um orçamento de impressão 3D.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-secondary transition-colors hover:text-primary"
                >
                  Orçamento
                </a>
              </li>
            </ul>
          </div>

          {/* Ajuda */}
          <div className="space-y-3 lg:col-span-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-dim">Ajuda</h2>
            <ul className="space-y-2.5">
              <FooterLink to="/sobre">Sobre</FooterLink>
              <FooterLink to="/conhecimento">Como funciona</FooterLink>
              <FooterLink to="/conhecimento#faq">FAQ</FooterLink>
              <FooterLink to="/conhecimento#termos">Garantia e termos</FooterLink>
            </ul>
          </div>

          {/* Novidades e contato direto */}
          <div className="space-y-3 lg:col-span-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-dim">Novidades</h2>
            {subscribed ? (
              <div className="flex items-center gap-2 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Inscrito.</span>
              </div>
            ) : (
              <form onSubmit={handleNewsletter} className="flex gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Seu e-mail"
                  aria-label="E-mail para novidades"
                  className="min-h-11 flex-1 rounded-xl border border-border-strong bg-surface px-3.5 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary"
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
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs font-medium text-secondary">
              <a
                href={waLink("Olá INOVAPRO3D! Preciso de ajuda.")}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-buy"
              >
                WhatsApp
              </a>
              <span aria-hidden="true" className="text-border-strong">
                ·
              </span>
              <a
                href={`mailto:${CONTACT.email}`}
                className="truncate transition-colors hover:text-primary"
              >
                {CONTACT.email}
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-border pt-6 md:flex-row">
          <p className="text-center text-xs font-medium text-dim md:text-left">
            © {new Date().getFullYear()} INOVA PRO 3D · Santa Maria do Pará, PA · Localização
            detalhada em breve
          </p>
          <div className="flex flex-wrap justify-center gap-5 text-xs font-medium text-secondary">
            <Link to="/conhecimento#privacidade" className="transition-colors hover:text-primary">
              Privacidade
            </Link>
            <Link to="/conhecimento#termos" className="transition-colors hover:text-primary">
              Termos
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
