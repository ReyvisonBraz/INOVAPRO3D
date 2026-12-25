import { ArrowRight, CheckCircle2, Copy, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/Button";
import type { Quote, Ticket } from "../../../types/domain";
import type { QuoteApprovalStatus } from "../hooks/useQuoteAdmin";

interface AdminQuoteApprovalSuccessProps {
  quote: Quote | Ticket;
  approvalStatus: QuoteApprovalStatus;
  onSendWhatsApp: () => void;
  onGoToOrders: () => void;
}

export function AdminQuoteApprovalSuccess({
  quote,
  approvalStatus,
  onSendWhatsApp,
  onGoToOrders,
}: AdminQuoteApprovalSuccessProps) {
  const shortProtocol = approvalStatus.orderId?.slice(0, 10).toUpperCase() || "";

  const handleCopyProtocolAndLink = async () => {
    const ordersUrl = `${window.location.origin}/meus-pedidos`;
    const summary = `Pedido #${shortProtocol} — ${quote.fileName}\nValor: R$ ${(approvalStatus.finalPrice ?? 0).toFixed(2).replace(".", ",")}\nAcompanhamento: ${ordersUrl}`;
    try {
      await navigator.clipboard.writeText(summary);
      toast.success("Protocolo e link copiados!");
    } catch {
      toast.error("Não foi possível copiar automaticamente. Copie o protocolo na tela.");
    }
  };

  return (
    <div className="text-center py-6 space-y-8">
      <div className="relative mb-6 flex justify-center">
        <div className="absolute inset-0 bg-green-500/10 blur-3xl rounded-full" />
        <div className="w-24 h-24 rounded-[32px] bg-green-500/10 text-green-500 flex items-center justify-center relative border-2 border-green-500/20 shadow-2xl">
          <CheckCircle2 className="w-12 h-12" />
        </div>
      </div>
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-green-400 block mb-1">
          Pedido Criado a partir do Orçamento
        </span>
        <h3 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
          PEDIDO REGISTRADO!
        </h3>
        <p className="text-xs text-white/60 mt-1 font-medium">
          Protocolo do pedido:{" "}
          <strong className="text-primary font-mono text-sm">#{shortProtocol}</strong>
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center rounded-full border border-blue-400/30 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-200">
            Produção: {approvalStatus.productionLabel || "Aguard. liberação"}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
              approvalStatus.financialState === "PAID"
                ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                : approvalStatus.financialState === "PARTIAL"
                  ? "border-sky-400/30 bg-sky-500/10 text-sky-300"
                  : "border-amber-400/30 bg-amber-400/10 text-amber-300"
            }`}
          >
            Pagamento: {approvalStatus.financialLabel || "A receber"}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-xl mx-auto text-left">
        <div className="p-6 bg-white/[0.02] border border-white/10 rounded-3xl space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white/70">
            Resumo do Pedido
          </h4>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-white/50">Projeto:</span>{" "}
              <span
                className="text-white/90 font-bold truncate max-w-[160px]"
                title={quote.fileName}
              >
                {quote.fileName}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/50">Infill:</span>{" "}
              <span className="text-white/90 font-bold">{approvalStatus.finalInfill}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/50">Tempo Impressão:</span>{" "}
              <span className="text-white/90 font-bold">{approvalStatus.finalTime}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/50">Peso Estimado:</span>{" "}
              <span className="text-white/90 font-bold">{approvalStatus.finalWeight}g</span>
            </div>
            <div className="pt-2 border-t border-white/10 flex justify-between items-baseline">
              <span className="text-white/50 text-xs uppercase font-bold">Total:</span>{" "}
              <span className="text-lg font-mono font-black text-primary tabular-nums">
                R$ {(approvalStatus.finalPrice ?? 0).toFixed(2).replace(".", ",")}
              </span>
            </div>
          </div>
        </div>
        <div className="p-6 bg-white/[0.02] border border-white/10 rounded-3xl space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-primary/15 border border-primary/25 rounded-lg flex items-center justify-center shrink-0 text-primary">
                <Copy className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white/90">
                Acompanhamento &amp; Cobrança
              </h4>
            </div>
            <p className="text-xs text-white/60 leading-relaxed">
              {approvalStatus.financialState === "PAID"
                ? "Pagamento confirmado no registro do pedido. Acompanhe a fila de produção na aba Pedidos."
                : "Você pode registrar entradas, confirmar recebimento integral ou avançar a produção diretamente na aba Pedidos."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyProtocolAndLink()}
            className="w-full min-h-11 py-2.5 bg-primary/15 hover:bg-primary/25 text-blue-200 hover:text-white text-xs font-bold rounded-xl transition-colors border border-primary/30"
          >
            Copiar Protocolo e Link
          </button>
        </div>
      </div>
      <div className="pt-6 border-t border-white/10 flex flex-wrap justify-center gap-3">
        <Button
          variant="outline"
          onClick={onSendWhatsApp}
          className="min-h-12 px-6 rounded-xl text-xs font-bold border-green-500/30 text-green-300 hover:bg-green-500/10 flex items-center gap-2"
        >
          <Smartphone className="w-4 h-4" /> Enviar por WhatsApp
        </Button>
        <button
          type="button"
          onClick={onGoToOrders}
          className="min-h-12 px-8 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold gap-2 flex items-center justify-center transition-colors"
        >
          Ir para os Pedidos <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
