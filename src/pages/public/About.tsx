import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin, MessageCircle } from "lucide-react";
import { BrandMark } from "../../components/brand/BrandLogo";
import { PageSEO } from "../../components/seo/PageSEO";
import { LocationModal } from "../../components/ui/LocationModal";
import { SocialLinks } from "../../components/ui/SocialLinks";
import { waLink } from "../../lib/config";

const SPECS = [
  { label: "Impressora", value: "Bambu Lab P2S + AMS" },
  { label: "Precisão", value: "±0,2 mm" },
  { label: "Prazo sob encomenda", value: "2 a 5 dias úteis" },
  { label: "Envio", value: "Todo o Brasil" },
];

export default function About() {
  const [locationOpen, setLocationOpen] = useState(false);

  return (
    <>
      <PageSEO
        title="Sobre"
        description="INOVA PRO 3D: impressão 3D própria em Santa Maria do Pará, PA com envio para todo o Brasil."
        path="/sobre"
      />

      <section className="container-section py-10 sm:py-16">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center gap-3">
            <BrandMark className="h-12 w-12 rounded-xl" />
            <button
              type="button"
              onClick={() => setLocationOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-dim transition-colors hover:text-primary"
            >
              <MapPin className="h-4 w-4 text-primary" />
              <span>Santa Maria do Pará, PA</span>
            </button>
          </div>

          <h1 className="mt-6 font-display text-[clamp(2rem,1.5rem+2vw,3rem)] font-bold leading-tight tracking-tight text-foreground">
            Sobre a INOVA PRO 3D
          </h1>

          <div className="mt-5 space-y-4 text-base leading-relaxed text-secondary">
            <p>
              Produzimos peças em impressão 3D em Santa Maria do Pará, PA, tanto modelos prontos do
              catálogo quanto projetos sob encomenda. Você fala direto com quem imprime, escolhe cor
              e acabamento e acompanha o pedido sem intermediários.
            </p>
            <p>
              As impressões saem de uma Bambu Lab P2S com sistema AMS e passam por limpeza de
              suportes e conferência manual antes do envio. Peças sob encomenda ficam prontas em
              média de 2 a 5 dias úteis, com entrega rastreada para todo o Brasil e reimpressão sem
              custo caso cheguem danificadas.
            </p>
          </div>

          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-y border-border py-7 sm:grid-cols-4">
            {SPECS.map((spec) => (
              <div key={spec.label}>
                <dt className="text-xs font-medium text-dim">{spec.label}</dt>
                <dd className="mt-1 font-display text-base font-bold text-foreground">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to="/catalogo"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-dark"
            >
              Ver catálogo
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={waLink("Olá INOVAPRO3D! Vim pela página Sobre e quero tirar uma dúvida.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-card px-6 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
            >
              <MessageCircle className="h-4 w-4 text-buy" />
              Chamar no WhatsApp
            </a>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-border pt-6">
            <SocialLinks />
            <p className="text-xs text-dim">Localização detalhada em breve.</p>
          </div>
        </div>
      </section>

      <LocationModal open={locationOpen} onClose={() => setLocationOpen(false)} />
    </>
  );
}
