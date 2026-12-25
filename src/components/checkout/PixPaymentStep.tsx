import { AlertTriangle, ArrowRight, Copy, QrCode, RefreshCw, WifiOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { describeDuration, formatClock } from "../../lib/duration";
import type { PaymentStatus } from "../../types/domain";
import { Button } from "../ui/Button";

export interface PixPaymentData {
  pixCode: string;
  qrCodeBase64?: string;
  qrCodeUrl?: string;
  /** Vencimento definido pelo servidor, em ISO 8601. */
  expiresAt?: string;
  paymentId?: string;
}

interface PixPaymentStepProps {
  payment: PixPaymentData | null;
  loading: boolean;
  onBack: () => void;
  onGenerate: () => void;
  onCopy: () => void;
  onTrackOrder: () => void;
  /** Estado financeiro vindo do servidor em tempo real (webhook), não do QR local. */
  remoteStatus?: PaymentStatus | null;
  /** `true` quando a confirmação em tempo real está tentando se recuperar. */
  connectionUnstable?: boolean;
  /** Mensagem persistente de falha ao gerar o Pix — nenhuma cobrança foi feita. */
  error?: string | null;
}

export function PixPaymentStep({
  payment,
  loading,
  onBack,
  onGenerate,
  onCopy,
  onTrackOrder,
  remoteStatus = null,
  connectionUnstable = false,
  error = null,
}: PixPaymentStepProps) {
  if (payment) {
    return (
      <PixPaymentPending
        payment={payment}
        loading={loading}
        onGenerate={onGenerate}
        onCopy={onCopy}
        onTrackOrder={onTrackOrder}
        remoteStatus={remoteStatus}
        connectionUnstable={connectionUnstable}
        error={error}
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="space-y-5">
        <SectionTitle label="Pagamento por Pix" />
        <div className="rounded-2xl border-2 border-primary bg-primary/8 p-5">
          <div className="mb-2 flex items-center gap-3">
            <QrCode className="h-6 w-6 text-primary" />
            <span className="font-display text-lg font-bold text-foreground">Pix</span>
          </div>
          <p className="text-xs leading-relaxed text-secondary">
            Aprovação rápida. Escaneie o QR Code ou copie o código no aplicativo do seu banco.
          </p>
        </div>
        {error && <PixErrorBanner message={error} />}
      </section>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="outline" className="min-h-13 flex-1 rounded-xl" onClick={onBack}>
          Voltar
        </Button>
        <Button
          size="lg"
          loading={loading}
          className="min-h-13 flex-[2] gap-2 rounded-xl"
          onClick={onGenerate}
        >
          Gerar Pix <ArrowRight className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}

type BlockedReason = "expired" | "rejected" | "canceled";

const BLOCKED_COPY: Record<BlockedReason, { title: string; description: string }> = {
  expired: {
    title: "Este código Pix venceu",
    description: "Nenhuma cobrança foi feita. Gere um novo código para concluir o pedido.",
  },
  rejected: {
    title: "Este pagamento foi recusado",
    description: "Nenhum valor foi cobrado. Gere um novo código para tentar novamente.",
  },
  canceled: {
    title: "Este pagamento foi cancelado",
    description: "Gere um novo código Pix para concluir o pedido.",
  },
};

function blockedReasonFor(remoteStatus: PaymentStatus | null): BlockedReason | null {
  switch (remoteStatus) {
    case "EXPIRED":
      return "expired";
    case "REJECTED":
      return "rejected";
    case "CANCELED":
      return "canceled";
    default:
      return null;
  }
}

function PixPaymentPending({
  payment,
  loading,
  onGenerate,
  onCopy,
  onTrackOrder,
  remoteStatus,
  connectionUnstable,
  error,
}: {
  payment: PixPaymentData;
  loading: boolean;
  onGenerate: () => void;
  onCopy: () => void;
  onTrackOrder: () => void;
  remoteStatus: PaymentStatus | null;
  connectionUnstable: boolean;
  error: string | null;
}) {
  const remainingMs = useTimeRemaining(payment.expiresAt);
  const localExpired = remainingMs !== null && remainingMs <= 0;
  const blockedReason = localExpired ? "expired" : blockedReasonFor(remoteStatus);

  return (
    <section className="space-y-5">
      <SectionTitle label="Pagamento Pix" />
      <div className="space-y-5 rounded-2xl border border-border bg-surface-card p-6">
        {blockedReason ? (
          <div className="space-y-4 text-center">
            <p className="font-display text-base font-bold text-foreground">
              {BLOCKED_COPY[blockedReason].title}
            </p>
            <p className="text-xs text-secondary">{BLOCKED_COPY[blockedReason].description}</p>
            {error && <PixErrorBanner message={error} />}
            <Button
              loading={loading}
              className="min-h-12 w-full gap-2 rounded-xl"
              onClick={onGenerate}
            >
              <RefreshCw className="h-4 w-4" /> Gerar novo código Pix
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center gap-4">
              {payment.qrCodeBase64 && (
                <img
                  src={`data:image/png;base64,${payment.qrCodeBase64}`}
                  alt="QR Code Pix"
                  className="h-48 w-48 rounded-xl border border-border bg-white p-2"
                />
              )}
              <p className="text-center text-sm text-secondary">
                Escaneie o QR Code com o aplicativo do seu banco.
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-dim">Ou copie o código Pix:</p>
              <div className="max-h-24 overflow-y-auto break-all rounded-xl border border-border bg-surface p-3 font-mono text-xs text-foreground">
                {payment.pixCode}
              </div>
              <Button
                variant="outline"
                className="min-h-12 w-full gap-2 rounded-xl"
                onClick={onCopy}
              >
                <Copy className="h-4 w-4" /> Copiar código Pix
              </Button>
            </div>

            {remainingMs !== null && <PixCountdown remainingMs={remainingMs} />}
            <PixWaitingIndicator connectionUnstable={connectionUnstable} />
          </>
        )}
      </div>
      <Button className="min-h-13 w-full rounded-xl" onClick={onTrackOrder}>
        Acompanhar pedido
      </Button>
    </section>
  );
}

function PixWaitingIndicator({ connectionUnstable }: { connectionUnstable: boolean }) {
  if (connectionUnstable) {
    return (
      <p
        role="status"
        aria-live="polite"
        className="flex items-center justify-center gap-2 border-t border-border pt-4 text-center text-xs text-amber-700 dark:text-amber-300"
      >
        <WifiOff className="h-3.5 w-3.5" /> Reconectando para confirmar o pagamento automaticamente…
      </p>
    );
  }

  return (
    <p
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 border-t border-border pt-4 text-center text-xs text-secondary"
    >
      <span className="h-2 w-2 rounded-full bg-primary" />
      Aguardando confirmação do pagamento…
    </p>
  );
}

function PixErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl border border-red-500/25 bg-red-500/10 p-4 text-left"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
      <div className="space-y-1">
        <p className="text-xs font-bold text-red-800 dark:text-red-300">
          Não foi possível gerar o Pix
        </p>
        <p className="text-xs text-foreground">{message}</p>
        <p className="text-xs text-secondary">Nenhuma cobrança foi feita.</p>
      </div>
    </div>
  );
}

function PixCountdown({ remainingMs }: { remainingMs: number }) {
  return (
    <p
      role="timer"
      aria-live="off"
      aria-label={`Código Pix válido por mais ${describeDuration(remainingMs)}`}
      className="text-center text-xs text-secondary"
    >
      Válido por mais{" "}
      <span className="font-mono font-semibold text-foreground">{formatClock(remainingMs)}</span>
    </p>
  );
}

/**
 * Conta o tempo restante a partir do vencimento enviado pelo servidor. O relógio
 * do dispositivo afeta apenas a apresentação: quem recusa um Pix vencido é o
 * provedor, nunca esta tela.
 */
function useTimeRemaining(expiresAt?: string): number | null {
  const target = useMemo(() => {
    if (!expiresAt) return null;
    const parsed = new Date(expiresAt).getTime();
    return Number.isNaN(parsed) ? null : parsed;
  }, [expiresAt]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (target === null) return;
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      // Temporizador encerrado no vencimento: sem tique perpétuo em segundo plano.
      if (current >= target) window.clearInterval(interval);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [target]);

  return target === null ? null : Math.max(0, target - now);
}

function SectionTitle({ label }: { label: string }) {
  return (
    <h3 className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.3em] text-primary sm:text-xs">
      <QrCode className="h-4 w-4" /> {label}
    </h3>
  );
}
