import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Atom,
  Box,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  HelpCircle,
  Layers,
  MessageCircle,
  Package,
  Ruler,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { PageSEO } from "../../components/seo/PageSEO";
import { Button } from "../../components/ui/Button";
import { useFirestoreCollection } from "../../hooks/useFirestoreCollection";
import { waLink } from "../../lib/config";
import { formatBRL } from "../../lib/pricing";
import type { Product } from "../../types/domain";

const faqs = [
  {
    category: "Básico",
    icon: Box,
    items: [
      {
        q: "O que é impressão 3D?",
        a: "É uma tecnologia que transforma um arquivo digital em um objeto físico real. A impressora deposita filamento camada por camada até formar a peça completa com precisão e bom acabamento.",
      },
      {
        q: "O que é PLA?",
        a: "PLA (Ácido Poliláctico) é um plástico obtido de fontes vegetais como milho e cana-de-açúcar. É firme, leve, ótimo para detalhes e disponível em diversas cores e acabamentos.",
      },
      {
        q: "Quanto tempo leva para ficar pronto?",
        a: "Para peças sob encomenda, o prazo médio é de 2 a 5 dias úteis, variando conforme tamanho e complexidade. Peças disponíveis em estoque podem ser liberadas mais rapidamente. Você acompanha tudo em Meus Pedidos.",
      },
      {
        q: "Vocês atendem Santa Maria do Pará e enviam para o Brasil?",
        a: "Sim! Temos produção própria em Santa Maria do Pará — PA com retirada combinada pelo WhatsApp e envio via Correios (PAC ou SEDEX) para todo o Brasil.",
      },
      {
        q: "Posso pedir um tamanho diferente?",
        a: "Sim! Trabalhamos com tamanhos personalizados dentro do volume útil da impressora (até 300×300×350 mm). Envie as medidas desejadas pelo WhatsApp para orçamento.",
      },
    ],
  },
  {
    category: "Materiais e cores",
    icon: Atom,
    items: [
      {
        q: "Qual a diferença entre PLA Fosco, PLA Pro, PLA Silk, PETG e TPU?",
        a: "PLA Fosco: acabamento opaco moderno que suaviza as linhas de camada. PLA Pro: acetinado, ótimo equilíbrio entre resistência e detalhe. PLA Silk: efeito sedoso/metálico ideal para presentes e colecionáveis. PETG: mais resistente para uso funcional. TPU: material flexível/emborrachado para encaixes e proteção.",
      },
      {
        q: "As peças são resistentes?",
        a: "Sim, adequadas ao uso indicado. Para peças que ficam expostas ao sol, calor acima de 60°C ou impacto constante, recomendamos PETG ou consultar nossa equipe antes da impressão.",
      },
      {
        q: "A cor fica exatamente igual à tela?",
        a: "Cada monitor calibra cores de forma diferente e pode haver pequena variação de tonalidade conforme o lote do filamento. Sempre confirmamos a disponibilidade da cor escolhida ao iniciar a produção.",
      },
    ],
  },
  {
    category: "Pagamento e pedidos",
    icon: Zap,
    items: [
      {
        q: "Quais formas de pagamento são aceitas?",
        a: "Aceitamos Pix (com desconto automático no checkout) e cartão de crédito via Mercado Pago, com parcelamento sujeito aos juros da operadora.",
      },
      {
        q: "Posso cancelar meu pedido?",
        a: "Sim, desde que a impressão ainda não tenha começado (status 'Aguardando pagamento' ou 'Na fila'). Após o início da produção, fale conosco imediatamente pelo WhatsApp para verificar o andamento.",
      },
      {
        q: "O que acontece se a peça chegar danificada?",
        a: "Reimprimimos e reenviamos sem custo adicional. Basta enviar foto do dano pelo WhatsApp em até 7 dias após o recebimento.",
      },
      {
        q: "Como acompanho o andamento do pedido?",
        a: "Acesse 'Meus Pedidos' com sua conta Google para ver a etapa de produção (recebido, na fila, em produção, pronto/envio e entregue), status do pagamento e código de rastreamento.",
      },
    ],
  },
  {
    category: "Arquivos e projetos sob medida",
    icon: Settings,
    items: [
      {
        q: "Qual arquivo preciso enviar para orçamento?",
        a: "Aceitamos STL, OBJ e 3MF. Se você tiver outro formato (STEP, Fusion 360) ou apenas uma foto/ideia, mande pelo WhatsApp que avaliamos a viabilidade.",
      },
      {
        q: "Não tenho arquivo 3D. Posso encomendar mesmo assim?",
        a: "Com certeza! Você pode escolher direto no catálogo pronto ou descrever sua ideia no WhatsApp para encontrarmos ou adaptarmos um modelo sob medida.",
      },
      {
        q: "Qual o tamanho máximo que vocês imprimem?",
        a: "Até 300×300×350 mm em peça única. Peças maiores podem ser divididas em partes com encaixe e acabamento.",
      },
    ],
  },
];

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface-card transition-colors hover:border-primary/35">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center justify-between gap-4 p-4 text-left sm:p-5"
      >
        <span className="pr-2 text-sm font-semibold leading-snug text-foreground">{q}</span>
        <span
          className={`shrink-0 text-dim transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        >
          <ChevronDown className="h-5 w-5" />
        </span>
      </button>
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
        aria-hidden={!open}
      >
        <div className="overflow-hidden">
          <p className="border-t border-border px-4 pb-5 pt-3 text-sm leading-relaxed text-secondary sm:px-5">
            {a}
          </p>
        </div>
      </div>
    </div>
  );
}

function StepCard({
  num,
  icon,
  title,
  desc,
}: {
  num: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface-card p-6 transition-colors hover:border-primary/35">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {icon}
        </div>
        <span className="font-mono text-xs font-bold text-dim">{num}</span>
      </div>
      <h3 className="font-display text-base font-bold text-foreground">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-secondary">{desc}</p>
    </div>
  );
}

function MaterialCard({
  color,
  name,
  tag,
  desc,
  best,
}: {
  color: string;
  name: string;
  tag: string;
  desc: string;
  best: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface-card p-5 transition-colors hover:border-primary/35">
      <div className="mb-3 flex items-center gap-3">
        <div
          className="h-9 w-9 shrink-0 rounded-xl border border-border-strong"
          style={{ backgroundColor: color }}
        />
        <div>
          <p className="font-display text-sm font-bold text-foreground">{name}</p>
          <span className="text-xs font-medium text-dim">{tag}</span>
        </div>
      </div>
      <p className="mb-3 text-xs leading-relaxed text-secondary">{desc}</p>
      <p className="text-xs font-semibold text-primary">Ideal para: {best}</p>
    </div>
  );
}

export default function Knowledge() {
  const [search, setSearch] = useState("");
  const { data: exampleProducts } = useFirestoreCollection<Product>("products", {
    constraints: (fs) => [fs.where("active", "==", true), fs.limit(6)],
    transform: (items) => items.filter((p) => p.images?.[0]).slice(0, 6),
    silent: true,
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return faqs;
    return faqs
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (i) => i.q.toLowerCase().includes(q) || i.a.toLowerCase().includes(q),
        ),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [search]);

  const totalResults = filtered.reduce((acc, cat) => acc + cat.items.length, 0);

  return (
    <div className="min-h-screen pb-16">
      <PageSEO
        title="Como Funciona, FAQ e Políticas"
        description="Entenda como funciona a impressão 3D na INOVA PRO 3D: materiais, prazos de 2 a 5 dias úteis, pagamento via Pix e cartão, FAQ, privacidade e termos."
        path="/conhecimento"
      />

      {/* HERO */}
      <section className="container-section pb-12 pt-10 sm:pb-16 sm:pt-14">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Impressão 3D descomplicada
          </p>
          <h1 className="mt-2 font-display text-[clamp(2rem,1.4rem+2.5vw,3.5rem)] font-bold leading-[1.06] tracking-tight text-foreground">
            Do arquivo digital à peça na sua mão
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-secondary sm:text-lg">
            Produção própria em Santa Maria do Pará — PA com acabamento calibrado, pagamento via Pix
            e cartão pelo Mercado Pago e envio para todo o Brasil.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {[
              { icon: <Ruler className="h-4 w-4" />, text: "Precisão ±0,2 mm" },
              { icon: <Clock className="h-4 w-4" />, text: "2 a 5 dias úteis sob encomenda" },
              { icon: <Package className="h-4 w-4" />, text: "Envio nacional" },
              { icon: <Shield className="h-4 w-4" />, text: "Garantia contra defeito" },
            ].map((chip) => (
              <div
                key={chip.text}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-card px-3.5 py-2 text-xs font-medium text-secondary"
              >
                <span className="text-primary">{chip.icon}</span>
                {chip.text}
              </div>
            ))}
          </div>
          <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {[
              { href: "#como-funciona", label: "Como funciona" },
              { href: "#materiais", label: "Materiais" },
              { href: "#faq", label: "FAQ" },
              { href: "#privacidade", label: "Privacidade" },
              { href: "#termos", label: "Termos" },
            ].map((anchor) => (
              <a
                key={anchor.href}
                href={anchor.href}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-border-strong bg-surface-elevated px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {anchor.label}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* O QUE É + FOTO REAL */}
      <section id="como-funciona" className="container-section scroll-mt-24 pb-16">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              O que é impressão 3D?
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Camada por camada até virar um objeto real
            </h2>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-secondary sm:text-base">
              <p>
                Em vez de imprimir tinta no papel, a impressora 3D deposita filamento termoplástico
                aquecido camada por camada, formando peças tridimensionais firmes e bem definidas.
              </p>
              <p>
                Você escolhe o modelo (do catálogo pronto ou um projeto próprio), define cor e
                acabamento, e nós cuidamos da impressão, limpeza, revisão e embalagem.
              </p>
            </div>
          </div>

          <div>
            <div className="aspect-[4/3] w-full overflow-hidden rounded-3xl border border-border bg-surface-card">
              <img
                src="/catalogo/decoracao-iluminacao/decoracao-iluminacao-01-640.webp"
                alt="Peças reais impressas em 3D pela INOVA PRO 3D"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>
            <p className="mt-2.5 text-center text-xs text-dim">
              Peça real produzida na oficina da INOVA PRO 3D em Santa Maria do Pará — PA.
            </p>
          </div>
        </div>
      </section>

      {/* PASSO A PASSO */}
      <section className="container-section pb-16">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Passo a passo
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Como fazer seu pedido
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StepCard
            num="01"
            icon={<Layers className="h-5 w-5" />}
            title="Escolha o modelo"
            desc="Navegue pelo catálogo pronto ou mande sua ideia ou arquivo STL/OBJ pelo WhatsApp."
          />
          <StepCard
            num="02"
            icon={<Settings className="h-5 w-5" />}
            title="Escolha cor e acabamento"
            desc="Selecione PLA Fosco, PLA Pro, PLA Silk, PETG ou TPU na cor desejada antes de adicionar ao carrinho."
          />
          <StepCard
            num="03"
            icon={<Zap className="h-5 w-5" />}
            title="Produzimos sua peça"
            desc="Prazo médio de 2 a 5 dias úteis sob encomenda. Acompanhe o status em Meus Pedidos."
          />
          <StepCard
            num="04"
            icon={<Package className="h-5 w-5" />}
            title="Entrega ou retirada"
            desc="Retirada combinada em Santa Maria do Pará ou envio pelos Correios com rastreamento."
          />
        </div>
      </section>

      {/* MATERIAIS */}
      <section id="materiais" className="container-section scroll-mt-24 pb-16">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Opções disponíveis
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Nossos materiais e acabamentos
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MaterialCard
            color="#6b7280"
            name="PLA Fosco"
            tag="Acabamento opaco"
            desc="Visual discreto e moderno que suaviza naturalmente as linhas de camada."
            best="Decoração, suportes e peças minimalistas"
          />
          <MaterialCard
            color="#1d4ed8"
            name="PLA Pro"
            tag="Padrão acetinado"
            desc="Ótimo equilíbrio entre nitidez de detalhes, rigidez e custo-benefício."
            best="Action figures, uso diário e protótipos"
          />
          <MaterialCard
            color="#ca8a04"
            name="PLA Silk"
            tag="Efeito sedoso"
            desc="Superfície com brilho metálico/acetinado que valoriza relevos e curvas."
            best="Presentes, troféus e colecionáveis"
          />
          <MaterialCard
            color="#047857"
            name="PETG Resistente"
            tag="Uso funcional"
            desc="Maior resistência mecânica e térmica para peças que sofrem esforço diário."
            best="Suportes, ganchos e utilidades"
          />
          <MaterialCard
            color="#1f242b"
            name="TPU Flexível"
            tag="Emborrachado"
            desc="Material flexível com boa absorção de impacto para proteções e encaixes."
            best="Capas, pés antiderrapantes e batentes"
          />
        </div>
      </section>

      {/* ESPECIFICAÇÕES */}
      <section className="container-section pb-16">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12">
          <div>
            <div className="aspect-[4/3] w-full overflow-hidden rounded-3xl border border-border bg-surface-card">
              <img
                src="/catalogo/action-figures-colecionaveis/action-figures-colecionaveis-01-640.webp"
                alt="Detalhe de acabamento em miniatura impressa em 3D"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>
            <p className="mt-2.5 text-center text-xs text-dim">
              Acabamento detalhado obtido com calibração contínua de extrusão e camadas.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Capacidade produtiva
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
              Bambu Lab P2S — alta precisão
            </h2>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {[
                { label: "Volume máximo", value: "300×300×350 mm" },
                { label: "Precisão média", value: "±0,2 mm" },
                { label: "Camada mínima", value: "até 0,08 mm" },
                { label: "Prazo sob encomenda", value: "2 a 5 dias úteis" },
                { label: "Materiais", value: "PLA / PETG / TPU" },
                { label: "Envio", value: "Todo o Brasil" },
              ].map((spec) => (
                <div
                  key={spec.label}
                  className="rounded-2xl border border-border bg-surface-card p-4"
                >
                  <p className="text-xs font-medium text-dim">{spec.label}</p>
                  <p className="mt-1 font-mono text-sm font-bold text-foreground">{spec.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* EXEMPLOS DO CATÁLOGO */}
      {exampleProducts.length > 0 && (
        <section className="container-section pb-16">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Exemplos reais
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
                Destaques do catálogo
              </h2>
            </div>
            <Link
              to="/catalogo"
              className="inline-flex min-h-11 items-center gap-1 px-1 text-xs font-semibold text-primary hover:text-primary-dark"
            >
              Ver todos <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {exampleProducts.map((p) => (
              <Link
                key={p.id}
                to={`/produto/${p.id}`}
                className="group overflow-hidden rounded-2xl border border-border bg-surface-card transition-colors hover:border-primary/40"
              >
                <div className="aspect-square overflow-hidden bg-surface-elevated">
                  <img
                    src={p.images[0]}
                    alt={p.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="p-3">
                  <p className="line-clamp-2 text-xs font-semibold text-foreground">{p.name}</p>
                  <p className="mt-1 font-mono text-xs font-bold text-primary">
                    {formatBRL(p.basePrice || 0)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* GARANTIAS */}
      <section className="container-section pb-16">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              icon: <CheckCircle2 className="h-5 w-5" />,
              title: "Qualidade conferida",
              desc: "Cada peça passa por inspeção visual antes da embalagem. Se não atender ao padrão, reimprimimos.",
            },
            {
              icon: <Shield className="h-5 w-5" />,
              title: "Embalagem reforçada",
              desc: "Proteção adequada para evitar avarias no transporte para qualquer região do país.",
            },
            {
              icon: <Package className="h-5 w-5" />,
              title: "Rastreamento incluso",
              desc: "Código de rastreamento dos Correios disponibilizado em Meus Pedidos após o despacho.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex gap-4 rounded-2xl border border-border bg-surface-card p-5"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                {item.icon}
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-foreground">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-secondary">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="container-section scroll-mt-24 pb-16">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Tire suas dúvidas
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Perguntas frequentes
          </h2>
        </div>

        <div className="mb-8 max-w-xl">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dim" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar dúvida..."
              aria-label="Pesquisar pergunta frequente"
              className="min-h-12 w-full rounded-xl border border-border-strong bg-surface-card pl-10 pr-11 text-sm text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary"
            />
            {search && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setSearch("")}
                className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-dim hover:bg-surface-elevated hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {search && (
            <p className="mt-2 text-xs font-medium text-dim">
              {totalResults === 0
                ? "Nenhum resultado"
                : `${totalResults} resultado${totalResults !== 1 ? "s" : ""}`}
            </p>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface-card py-12 text-center">
            <HelpCircle className="mx-auto mb-3 h-8 w-8 text-dim" />
            <p className="mb-4 text-sm font-medium text-secondary">
              Nenhuma dúvida encontrada para “{search}”.
            </p>
            <a
              href={waLink(`Olá INOVAPRO3D! Tenho uma dúvida: ${search}`)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-xs font-semibold text-white hover:bg-primary-dark"
            >
              Perguntar pelo WhatsApp
            </a>
          </div>
        ) : (
          <div className="space-y-8">
            {filtered.map((cat) => (
              <div key={cat.category}>
                <div className="mb-3 flex items-center gap-2.5 border-b border-border pb-2.5">
                  <cat.icon className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-dim">
                    {cat.category}
                  </h3>
                  <span className="rounded-full bg-surface-elevated px-2 py-0.5 font-mono text-xs font-medium text-dim">
                    {cat.items.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {cat.items.map((item) => (
                    <FAQItem key={item.q} q={item.q} a={item.a} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* POLÍTICA DE PRIVACIDADE (LGPD) */}
      <section id="privacidade" className="container-section scroll-mt-24 pb-12">
        <div className="rounded-3xl border border-border bg-surface-card p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Política de Privacidade e Cookies (LGPD)
            </h2>
          </div>
          <div className="space-y-3 text-sm leading-relaxed text-secondary">
            <p>
              A INOVA PRO 3D coleta apenas os dados estritamente necessários para identificar sua
              conta, registrar pedidos, emitir orçamentos, calcular entregas e enviar atualizações
              sobre a produção.
            </p>
            <p>
              Utilizamos cookies essenciais para o funcionamento do carrinho, tema escolhido e
              sessão autenticada. Cookies de medição e estatísticas só são ativados mediante seu
              consentimento explícito no aviso de cookies.
            </p>
            <p>
              Você pode solicitar acesso, correção ou exclusão de seus dados pessoais a qualquer
              momento pelos nossos canais de atendimento abaixo. Não vendemos nem compartilhamos
              dados pessoais com terceiros fora dos provedores essenciais de pagamento, envio e
              hospedagem.
            </p>
          </div>
        </div>
      </section>

      {/* TERMOS DE USO */}
      <section id="termos" className="container-section scroll-mt-24 pb-16">
        <div className="rounded-3xl border border-border bg-surface-card p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileText className="h-5 w-5" />
            </div>
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Termos de Uso, Produção e Garantia
            </h2>
          </div>
          <div className="space-y-3 text-sm leading-relaxed text-secondary">
            <p>
              As peças impressas em 3D passam por processo aditivo (camada por camada), podendo
              apresentar leves marcas características da tecnologia e discretas variações de
              tonalidade conforme o lote do filamento.
            </p>
            <p>
              O prazo médio de produção sob encomenda é de 2 a 5 dias úteis após a confirmação do
              pagamento ou aprovação do orçamento. Valores pagos no Pix possuem desconto automático
              exibido no checkout; compras no cartão são processadas via Mercado Pago com eventuais
              juros da operadora conforme parcelamento selecionado.
            </p>
            <p>
              Cancelamentos são aceitos antes do início da impressão. Caso a peça chegue avariada no
              transporte ou com defeito de fabricação, garantimos a reimpressão e reenvio sem custo
              mediante envio de foto pelo WhatsApp em até 7 dias corridos após o recebimento.
            </p>
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="container-section">
        <div className="rounded-3xl bg-primary p-8 text-white sm:p-10">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold leading-tight sm:text-3xl">
              Pronto para tirar sua peça do papel?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-blue-100 sm:text-base">
              Explore o catálogo pronto ou fale direto com nossa equipe em Santa Maria do Pará pelo
              WhatsApp.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link to="/catalogo">
                <Button className="min-h-12 w-full bg-white text-primary hover:bg-blue-50 sm:w-auto">
                  Ver catálogo <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <a
                href={waLink("Olá INOVAPRO3D! Preciso de ajuda para escolher minha peça.")}
                target="_blank"
                rel="noreferrer"
              >
                <Button
                  variant="outline"
                  className="min-h-12 w-full border-white/40 bg-transparent text-white hover:bg-white/15 sm:w-auto"
                >
                  <MessageCircle className="mr-2 h-4 w-4" /> Falar no WhatsApp
                </Button>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
