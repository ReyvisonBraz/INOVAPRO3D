import { MapPin, MessageCircle, Truck } from "lucide-react";
import { waLink } from "../../lib/config";
import { ResponsiveSheet } from "./ResponsiveSheet";

interface LocationModalProps {
  open: boolean;
  onClose: () => void;
}

export function LocationModal({ open, onClose }: LocationModalProps) {
  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title="Santa Maria do Pará — PA"
      subtitle="Inova Pro 3D · Produção própria"
      titleId="location-modal-title"
      closeLabel="Fechar janela de localização"
      icon={<MapPin className="h-5 w-5" />}
      footer={
        <div className="flex flex-col gap-2.5 sm:flex-row">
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
      }
    >
      <div className="rounded-xl border border-border bg-surface-elevated p-4">
        <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
          Localização detalhada em breve
        </span>
        <p className="mt-3 text-sm leading-relaxed text-secondary">
          Atendemos localmente em Santa Maria do Pará com retirada combinada e enviamos para todo o
          Brasil via Correios. O endereço completo de atendimento presencial será publicado aqui em
          breve.
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2.5 text-xs font-medium text-dim">
        <Truck className="h-4 w-4 shrink-0 text-primary" />
        <span>Entrega local combinada e despacho nacional com código de rastreamento.</span>
      </div>
    </ResponsiveSheet>
  );
}
