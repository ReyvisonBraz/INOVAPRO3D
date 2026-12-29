import { Link } from "react-router-dom";
import { ArrowRight, Box, Home, MessageCircle } from "lucide-react";
import { PageSEO } from "../../components/seo/PageSEO";
import { Button } from "../../components/ui/Button";
import { categoryNameToSlug } from "../../lib/categoryTree";
import { waLink } from "../../lib/config";

const quickLinks = ["Colecionáveis", "Decoração", "Utilidades", "Articulados", "Games"];

export default function NotFound() {
  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center px-6 py-16 text-center">
      <PageSEO
        title="Página não encontrada"
        description="A página que você procura não existe. Explore o catálogo de peças impressas em 3D ou fale com nosso suporte."
        path="/404"
        noindex
      />
      <div className="mx-auto w-full max-w-lg">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface-card text-primary">
          <Box className="h-8 w-8" />
        </div>

        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Erro 404</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
          Página não encontrada
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-secondary sm:text-base">
          Essa página não existe ou foi movida. Volte ao início ou explore o catálogo abaixo.
        </p>

        <div className="mt-8">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-dim">
            Categorias populares
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {quickLinks.map((label) => (
              <Link
                key={label}
                to={`/catalogo?categoria=${categoryNameToSlug(label)}`}
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface-card px-4 py-2 text-xs font-semibold text-secondary transition-colors hover:border-primary/40 hover:text-primary"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/catalogo">
            <Button className="min-h-12 w-full gap-2 px-6 sm:w-auto">
              Ver catálogo <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/">
            <Button variant="outline" className="min-h-12 w-full gap-2 px-6 sm:w-auto">
              <Home className="h-4 w-4" /> Voltar ao início
            </Button>
          </Link>
        </div>

        <a
          href={waLink(
            "Olá INOVAPRO3D! Estava navegando e encontrei uma página que não existe. Podem me ajudar?",
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-secondary transition-colors hover:text-primary"
        >
          <MessageCircle className="h-4 w-4" />
          Falar com suporte
        </a>
      </div>
    </div>
  );
}
