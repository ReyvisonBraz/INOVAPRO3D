import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown, HelpCircle, MessageCircle, Search, X } from "lucide-react";
import { PageSEO } from "../../components/seo/PageSEO";
import { waLink } from "../../lib/config";

const FLOW = [
  {
    n: "1",
    title: "Escolha ou envie",
    text: "Pegue uma peça do catálogo ou mande STL, foto ou medida pelo WhatsApp.",
  },
  {
    n: "2",
    title: "Produção em 2 a 5 dias úteis",
    text: "Imprimimos na cor e acabamento escolhidos e revisamos cada peça antes de embalar.",
  },
  {
    n: "3",
    title: "Retirada ou envio rastreado",
    text: "Retirada combinada em Santa Maria do Pará ou envio via Correios com código.",
  },
];

const MATERIALS = [
  {
    color: "#6b7280",
    name: "PLA Fosco",
    text: "Acabamento opaco que suaviza as linhas de camada. Bom para decoração e suportes.",
  },
  {
    color: "#1849d6",
    name: "PLA Pro",
    text: "Equilíbrio entre detalhe e firmeza. Ótimo para colecionáveis e uso diário.",
  },
  {
    color: "#ca8a04",
    name: "PLA Silk",
    text: "Brilho sedoso metálico que destaca curvas. Indicado para presentes e troféus.",
  },
  {
    color: "#047857",
    name: "PETG",
    text: "Mais resistência a calor e esforço mecânico. Ideal para ganchos e utilidades.",
  },
  {
    color: "#1f242b",
    name: "TPU",
    text: "Material flexível e emborrachado para capas, batentes e encaixes.",
  },
];

const faqs = [
  {
    category: "Pedidos e prazos",
    items: [
      {
        q: "Quanto tempo leva para ficar pronto?",
        a: "Peças sob encomenda levam em média 2 a 5 dias úteis. Itens em estoque saem mais rápido. Você acompanha tudo em Meus Pedidos.",
      },
      {
        q: "Vocês entregam em todo o Brasil?",
        a: "Sim. Produzimos em Santa Maria do Pará, PA, com retirada combinada ou envio via Correios (PAC/SEDEX) para qualquer estado.",
      },
      {
        q: "Qual o tamanho máximo de impressão?",
        a: "Até 300×300×350 mm em peça única. Projetos maiores podem ser divididos em partes com encaixe.",
      },
      {
        q: "Posso cancelar meu pedido?",
        a: "Sim, antes de a impressão começar. Depois que entrar em produção, chame no WhatsApp para verificarmos o andamento.",
      },
    ],
  },
  {
    category: "Materiais e cores",
    items: [
      {
        q: "As peças são resistentes ao sol e calor?",
        a: "Para áreas expostas ao sol, calor acima de 60°C ou esforço contínuo, recomendamos PETG em vez de PLA.",
      },
      {
        q: "A cor fica igual à da tela?",
        a: "Pode haver pequena variação de tom conforme o lote do filamento e a calibração de cada tela.",
      },
    ],
  },
  {
    category: "Pagamento e garantia",
    items: [
      {
        q: "Quais formas de pagamento vocês aceitam?",
        a: "Pix com desconto automático no checkout e cartão de crédito via Mercado Pago.",
      },
      {
        q: "E se a peça chegar danificada?",
        a: "Reimprimimos e reenviamos sem custo. Basta mandar foto pelo WhatsApp em até 7 dias após o recebimento.",
      },
      {
        q: "Não tenho arquivo 3D. Posso encomendar?",
        a: "Sim. Mande foto, referência ou medida no WhatsApp que avaliamos a modelagem e o orçamento.",
      },
      {
        q: "Quais arquivos vocês aceitam?",
        a: "STL, OBJ e 3MF. Se tiver STEP ou arquivo de CAD, envie pelo WhatsApp para conferirmos.",
      },
    ],
  },
];

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden border-b border-border last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center justify-between gap-4 py-4 text-left"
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
          <p className="pb-4 text-sm leading-relaxed text-secondary">{a}</p>
        </div>
      </div>
    </div>
  );
}

function DisclosureSection({
  id,
  title,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-b border-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left"
      >
        <h2 className="font-display text-lg font-bold text-foreground sm:text-xl">{title}</h2>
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
          <div className="space-y-3 pb-6 text-sm leading-relaxed text-secondary">{children}</div>
        </div>
      </div>
    </section>
  );
}

export default function Knowledge() {
  const { hash } = useLocation();
  const [search, setSearch] = useState("");
  const [privacyOpen, setPrivacyOpen] = useState(() => hash === "#privacidade");
  const [termsOpen, setTermsOpen] = useState(() => hash === "#termos");

  useEffect(() => {
    if (hash === "#privacidade") setPrivacyOpen(true);
    if (hash === "#termos") setTermsOpen(true);
  }, [hash]);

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

  return (
    <div className="min-h-screen pb-16">
      <PageSEO
        title="Dúvidas e informações"
        description="Como funciona a impressão 3D na INOVA PRO 3D, materiais, perguntas frequentes, privacidade e termos."
        path="/conhecimento"
      />

      <div className="container-section">
        <div className="mx-auto max-w-4xl">
          {/* Topo enxuto */}
          <section className="pb-8 pt-6 sm:pb-10 sm:pt-10">
            <h1 className="font-display text-[clamp(1.9rem,1.4rem+2vw,2.75rem)] font-bold leading-tight tracking-tight text-foreground">
              Dúvidas e informações
            </h1>

            <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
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
                  onClick={() => {
                    if (anchor.href === "#privacidade") setPrivacyOpen(true);
                    if (anchor.href === "#termos") setTermsOpen(true);
                  }}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-border-strong bg-surface-card px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {anchor.label}
                </a>
              ))}
            </div>
          </section>

          {/* Como funciona (tipográfico, sem caixas/ícones repetitivos) */}
          <section
            id="como-funciona"
            className="scroll-mt-24 border-t border-border py-10 sm:py-12"
          >
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Como funciona
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {FLOW.map((item) => (
                <div key={item.n}>
                  <span className="font-mono text-xs font-bold text-primary">{item.n}.</span>
                  <h3 className="mt-1 font-display text-base font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-secondary">{item.text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Materiais */}
          <section id="materiais" className="scroll-mt-24 border-t border-border py-10 sm:py-12">
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Materiais
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {MATERIALS.map((mat) => (
                <div key={mat.name} className="flex items-start gap-3">
                  <span
                    className="mt-1 h-4 w-4 shrink-0 rounded-full border border-border-strong"
                    style={{ backgroundColor: mat.color }}
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="font-display text-sm font-bold text-foreground">{mat.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-secondary">{mat.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* FAQ */}
          <section id="faq" className="scroll-mt-24 border-t border-border py-10 sm:py-12">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
                Perguntas frequentes
              </h2>
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dim" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar dúvida..."
                  aria-label="Buscar pergunta frequente"
                  className="min-h-11 w-full rounded-xl border border-border-strong bg-surface-card pl-10 pr-11 text-sm text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={() => setSearch("")}
                    className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-dim hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-border bg-surface-card py-10 text-center">
                <HelpCircle className="mx-auto mb-2.5 h-7 w-7 text-dim" />
                <p className="text-sm text-secondary">Nada encontrado para “{search}”.</p>
                <a
                  href={waLink(`Olá INOVAPRO3D! Tenho uma dúvida: ${search}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-xs font-semibold text-white hover:bg-primary-dark"
                >
                  Perguntar no WhatsApp
                </a>
              </div>
            ) : (
              <div className="mt-6 space-y-8">
                {filtered.map((cat) => (
                  <div key={cat.category}>
                    <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-dim">
                      {cat.category}
                    </h3>
                    <div className="rounded-2xl border border-border bg-surface-card px-4 sm:px-5">
                      {cat.items.map((item) => (
                        <FAQItem key={item.q} q={item.q} a={item.a} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Políticas recolhíveis */}
          <div className="border-t border-border">
            <DisclosureSection
              id="privacidade"
              title="Privacidade e cookies"
              open={privacyOpen}
              onToggle={() => setPrivacyOpen((v) => !v)}
            >
              <p>
                Coletamos apenas os dados necessários para identificar sua conta, registrar pedidos,
                orçamentos e entregas.
              </p>
              <p>
                Cookies essenciais mantêm carrinho, tema e sessão. Cookies de medição só são
                ativados se você aceitar no aviso de cookies.
              </p>
              <p>
                Para consultar, corrigir ou excluir seus dados, basta chamar pelos nossos canais de
                atendimento. Não vendemos nem compartilhamos dados fora dos provedores de pagamento,
                envio e hospedagem.
              </p>
            </DisclosureSection>

            <DisclosureSection
              id="termos"
              title="Termos de uso e garantia"
              open={termsOpen}
              onToggle={() => setTermsOpen((v) => !v)}
            >
              <p>
                Peças impressas em 3D são feitas camada por camada e podem apresentar marcas leves
                do processo e pequenas variações de cor entre lotes de filamento.
              </p>
              <p>
                Prazo médio sob encomenda: 2 a 5 dias úteis após confirmação do pagamento. Pix tem
                desconto exibido no checkout; cartão é processado via Mercado Pago com juros da
                operadora conforme parcelas.
              </p>
              <p>
                Cancelamentos são aceitos antes do início da impressão. Se a peça chegar avariada ou
                com defeito, reimprimimos sem custo mediante foto pelo WhatsApp em até 7 dias após o
                recebimento.
              </p>
            </DisclosureSection>
          </div>

          {/* Linha simples de contato */}
          <div className="mt-10 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <p className="text-sm font-medium text-secondary">Ainda tem alguma dúvida?</p>
            <a
              href={waLink("Olá INOVAPRO3D! Tenho uma dúvida sobre um pedido.")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-buy px-5 text-sm font-semibold text-white transition-colors hover:bg-buy-dark"
            >
              <MessageCircle className="h-4 w-4" />
              Falar no WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
