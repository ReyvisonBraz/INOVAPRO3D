import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Boxes,
  Cpu,
  Gauge,
  HeartHandshake,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Target,
  Truck,
} from "lucide-react";
import { PageSEO } from "../../components/seo/PageSEO";
import { BrandMark, BrandWordmark } from "../../components/brand/BrandLogo";
import { LocationModal } from "../../components/ui/LocationModal";
import { SocialLinks } from "../../components/ui/SocialLinks";
import { waLink } from "../../lib/config";

const STATS = [
  { icon: Gauge, value: "±0,2 mm", label: "Precisão de camada" },
  { icon: Cpu, value: "Bambu Lab P2S", label: "Equipamento + AMS" },
  { icon: Truck, value: "Brasil todo", label: "Entrega rastreada" },
  { icon: ShieldCheck, value: "Garantida", label: "Reimpressão sem custo" },
];

const WHAT = [
  {
    icon: Boxes,
    title: "Catálogo pronto",
    text: "Peças selecionadas para imprimir — escolha cor e acabamento e finalize em poucos cliques.",
  },
  {
    icon: Cpu,
    title: "Sob encomenda",
    text: "Tem seu próprio arquivo 3D (STL/OBJ/3MF) ou uma ideia? Envie e receba orçamento claro.",
  },
  {
    icon: Target,
    title: "Revisão real",
    text: "Cada peça é calibrada e conferida antes de embalar — encaixe, resistência e acabamento.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Escolha ou envie",
    text: "Selecione um produto do catálogo ou envie seu modelo pelo WhatsApp.",
  },
  {
    n: "02",
    title: "Produção calibrada",
    text: "Imprimimos na cor e material adequados. Prazo médio de 2 a 5 dias úteis sob encomenda.",
  },
  {
    n: "03",
    title: "Acabamento",
    text: "Limpeza de suportes e revisão visual de cada unidade antes do despacho.",
  },
  {
    n: "04",
    title: "Entrega rastreada",
    text: "Retirada combinada em Santa Maria do Pará ou envio para todo o Brasil via Correios.",
  },
];

const VALUES = [
  {
    icon: Target,
    title: "Precisão",
    text: "Equipamento calibrado para acabamento consistente, peça após peça.",
  },
  {
    icon: HeartHandshake,
    title: "Transparência",
    text: "Preço claro, prazos reais e comunicação direta com quem produz.",
  },
  {
    icon: ShieldCheck,
    title: "Confiança",
    text: "Chegou com defeito ou avaria? Reimprimimos e reenviamos sem custo.",
  },
];

function SectionTitle({
  kicker,
  title,
  center,
}: {
  kicker: string;
  title: string;
  center?: boolean;
}) {
  return (
    <div className={center ? "text-center" : ""}>
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">{kicker}</p>
      <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        {title}
      </h2>
    </div>
  );
}

export default function About() {
  const [locationOpen, setLocationOpen] = useState(false);

  return (
    <>
      <PageSEO
        title="Sobre Nós"
        description="Conheça a INOVA PRO 3D — produção própria de impressão 3D em Santa Maria do Pará — PA com envio para todo o Brasil."
        path="/sobre"
      />

      <div className="relative overflow-hidden">
        {/* HERO */}
        <section className="container-section py-12 text-center sm:py-20">
          <div className="mx-auto mb-5 w-fit">
            <BrandMark className="mx-auto h-16 w-16 rounded-2xl" />
          </div>

          <button
            type="button"
            onClick={() => setLocationOpen(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface-card px-4 py-1.5 text-xs font-semibold text-secondary transition-colors hover:border-primary/40 hover:text-primary"
          >
            <MapPin className="h-3.5 w-3.5 text-primary" />
            Santa Maria do Pará — PA · Ver localização
          </button>

          <h1 className="mt-5 font-display text-[clamp(2rem,1.4rem+2.5vw,3.25rem)] font-bold leading-[1.06] tracking-tight text-foreground">
            Do digital ao <span className="brand-gradient-text">objeto real</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-secondary sm:text-base">
            A <BrandWordmark className="align-middle text-sm sm:text-base" /> nasceu para tornar a
            impressão 3D acessível, confiável e direta. Unimos precisão técnica e atendimento humano
            em Santa Maria do Pará — PA.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/catalogo"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark sm:w-auto"
            >
              Ver catálogo <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={waLink("Olá INOVAPRO3D! Vim pela página Sobre e quero saber mais.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-card px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated sm:w-auto"
            >
              <MessageCircle className="h-4 w-4 text-buy" /> Falar no WhatsApp
            </a>
          </div>
        </section>

        {/* STATS */}
        <section className="container-section pb-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
            {STATS.map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-border bg-surface-card p-5 text-center"
              >
                <s.icon className="mx-auto mb-2.5 h-5 w-5 text-primary" />
                <p className="font-display text-lg font-bold leading-tight text-foreground sm:text-xl">
                  {s.value}
                </p>
                <p className="mt-1 text-xs text-dim">{s.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* MISSÃO */}
        <section className="container-section py-14 sm:py-16">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-10">
            <div>
              <SectionTitle kicker="Nossa missão" title="Tecnologia que vira coisa de verdade" />
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-secondary sm:text-base">
                <p>
                  Acreditamos que a fabricação digital deixou de ser coisa apenas de grandes
                  indústrias. Hoje qualquer pessoa pode encomendar uma peça única, um reparo, um
                  presente ou um protótipo com ótimo acabamento e preço justo.
                </p>
                <p>
                  Trabalhamos de forma enxuta e transparente: você vê o preço real, escolhe cor e
                  acabamento, acompanha cada etapa do pedido e fala direto com quem produz.
                </p>
              </div>
            </div>

            <div className="grid gap-3">
              {VALUES.map((v) => (
                <div
                  key={v.title}
                  className="flex gap-4 rounded-2xl border border-border bg-surface-card p-5"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <v.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">{v.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-secondary">{v.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* O QUE FAZEMOS */}
        <section className="container-section py-4">
          <SectionTitle kicker="O que fazemos" title="Da peça pronta ao projeto exclusivo" center />
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {WHAT.map((w) => (
              <div key={w.title} className="rounded-2xl border border-border bg-surface-card p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <w.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-foreground">{w.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary">{w.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* COMO TRABALHAMOS */}
        <section className="container-section py-14 sm:py-16">
          <SectionTitle kicker="Como trabalhamos" title="Do pedido à sua porta" center />
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-2xl border border-border bg-surface-card p-6">
                <span className="font-mono text-2xl font-bold text-primary/60">{s.n}</span>
                <h3 className="mt-2 font-display text-base font-bold text-foreground">{s.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-secondary">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* LOCAL + CTA */}
        <section className="container-section pb-16">
          <div className="rounded-3xl border border-border bg-surface-card p-8 text-center sm:p-12">
            <button
              type="button"
              onClick={() => setLocationOpen(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface-elevated px-4 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <MapPin className="h-4 w-4 text-primary" />
              Santa Maria do Pará — PA · Localização detalhada em breve
            </button>
            <h2 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
              Pronto para tirar sua ideia do papel?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-secondary sm:text-base">
              Explore o catálogo ou fale com a gente pelo WhatsApp.
            </p>

            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/catalogo"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark sm:w-auto"
              >
                Explorar catálogo <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-8 flex flex-col items-center gap-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-dim">
                Acompanhe a gente
              </p>
              <SocialLinks className="justify-center" />
            </div>
          </div>
        </section>
      </div>

      <LocationModal open={locationOpen} onClose={() => setLocationOpen(false)} />
    </>
  );
}
