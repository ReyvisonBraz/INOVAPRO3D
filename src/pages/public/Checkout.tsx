import { Fragment, useEffect, useRef, useState } from "react";
import { PageSEO } from "../../components/seo/PageSEO";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  ArrowRight,
  Package,
  ChevronRight,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { useCart } from "../../contexts/CartContext";
import { useAuth } from "../../contexts/AuthContext";
import { Button } from "../../components/ui/Button";
import { auth } from "../../services/firebase";
import { toast } from "sonner";
import { trackBeginCheckout, trackPurchase } from "../../lib/analytics";
import { ApiClientError, formatSupportCode, readApiError } from "../../lib/apiError";
import { isEnabled as isMercadoPagoEnabled } from "../../lib/mercadopago/config";
import { usePayment } from "../../hooks/usePayment";
import { useOrderPaymentStatus } from "../../hooks/useOrderPaymentStatus";
import { PixPaymentStep, type PixPaymentData } from "../../components/checkout/PixPaymentStep";

interface OrderTotals {
  subtotal: number;
  discount: number;
  total: number;
}

export default function Checkout() {
  const { items, total, clearCart, updateQuantity, removeItem } = useCart();
  const { user, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const mpEnabled = isMercadoPagoEnabled();
  const {
    loading: paymentLoading,
    error: paymentError,
    processPayment,
    reset: resetPayment,
  } = usePayment();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [confirmedTotals, setConfirmedTotals] = useState<OrderTotals | null>(null);
  const [pixData, setPixData] = useState<PixPaymentData | null>(null);
  const checkoutTotal = confirmedTotals?.total ?? total;

  // Fonte da confirmação automática: assinatura em tempo real do pedido,
  // ativa somente durante a etapa de pagamento. Encerra sozinha em estado
  // final e ao sair da etapa (enabled passa a false).
  const paymentStatusRealtime = useOrderPaymentStatus(createdOrderId, {
    enabled: step === 2 && mpEnabled,
  });

  const trackedCheckout = useRef(false);
  const trackedPurchase = useRef(false);
  const lastTotalRef = useRef(0);
  useEffect(() => {
    if (total > 0) lastTotalRef.current = total;
  }, [total]);
  useEffect(() => {
    if (step >= 1 && items.length > 0 && !trackedCheckout.current) {
      trackedCheckout.current = true;
      trackBeginCheckout(lastTotalRef.current);
    }
  }, [step, items.length]);

  const ensureCheckoutUser = async () => {
    if (user) return user;
    try {
      setAuthLoading(true);
      await loginWithGoogle();
      const u = auth.currentUser;
      if (!u) {
        toast.error("Login não concluído.");
        return null;
      }
      toast.success("Login concluído!");
      return u;
    } catch {
      toast.error("Login cancelado.");
      return null;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCompleteOrder = async () => {
    // Reforça o `disabled` do botão: nenhum disparo duplo entra, mesmo por
    // Enter repetido ou chamada programática, enquanto a anterior está em voo.
    if (loading) return;
    const checkoutUser = await ensureCheckoutUser();
    if (!checkoutUser) return;

    setLoading(true);
    try {
      const idToken = await checkoutUser.getIdToken();
      const payloadItems = items.map((i) => ({
        type: i.type,
        productId: i.productId,
        materialId: i.materialId,
        quantity: i.quantity,
        ...(i.options ? { options: i.options } : {}),
      }));

      // Nome e e-mail não são enviados: o servidor os obtém do token verificado.
      const resp = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ items: payloadItems }),
      });
      if (!resp.ok) {
        throw await readApiError(resp, "Não foi possível gerar o pedido agora. Tente novamente.");
      }
      const order = (await resp.json()) as {
        orderId: string;
        subtotal: number;
        discount: number;
        total: number;
      };
      const { orderId, total: serverTotal } = order;

      // Só o `orderId`: destinatário, nome e total saem do pedido no servidor.
      fetch("/api/notify/new-order", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ orderId }),
      }).catch(() => {});

      setCreatedOrderId(orderId);
      setConfirmedTotals({
        subtotal: order.subtotal,
        discount: order.discount,
        total: order.total,
      });

      if (mpEnabled) {
        setStep(2);
      } else {
        if (!trackedPurchase.current) {
          trackedPurchase.current = true;
          trackPurchase(serverTotal, orderId);
        }
        setStep(3);
        clearCart();
        toast.success("Pedido recebido!", {
          description: "Entraremos em contato para combinar pagamento e entrega.",
        });
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Não foi possível gerar o pedido agora. Tente novamente.";
      const supportCode =
        error instanceof ApiClientError ? formatSupportCode(error.correlationId) : null;
      toast.error(message, {
        description: supportCode ? `Código de atendimento: ${supportCode}` : undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleProcessPayment = async () => {
    if (!createdOrderId || !user || loading) return;

    setLoading(true);
    resetPayment();

    try {
      const result = await processPayment(createdOrderId);

      if (result.success) {
        if (result.pixCode) {
          setPixData({
            pixCode: result.pixCode,
            qrCodeBase64: result.qrCodeBase64,
            qrCodeUrl: result.qrCodeUrl,
            expiresAt: result.expiresAt,
            paymentId: result.paymentId,
          });
        } else if (result.status === "approved") {
          handlePaymentSuccess(result.paymentId);
        }
      }
    } catch {
      toast.error("Erro ao processar pagamento. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = (paymentId?: string) => {
    if (!trackedPurchase.current && createdOrderId) {
      trackedPurchase.current = true;
      trackPurchase(checkoutTotal, createdOrderId);
    }
    setStep(3);
    clearCart();
    toast.success("Pagamento aprovado!", {
      description: `Pedido confirmado. ${paymentId ? `ID: ${paymentId}` : ""}`,
    });
  };

  // O QR Code some sozinho quando o webhook confirma o pagamento — a pessoa
  // não precisa recarregar a página nem clicar em nada.
  useEffect(() => {
    if (step === 2 && paymentStatusRealtime.paymentStatus === "APPROVED") {
      handlePaymentSuccess(pixData?.paymentId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, paymentStatusRealtime.paymentStatus]);

  const copyPixCode = () => {
    if (pixData?.pixCode) {
      navigator.clipboard.writeText(pixData.pixCode);
      toast.success("Código Pix copiado!");
    }
  };

  if (items.length === 0 && step !== 3) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center p-6 text-center">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface-card text-dim">
          <Package className="h-8 w-8" />
        </div>
        <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
          Seu carrinho está vazio
        </h2>
        <p className="mb-8 mt-2 text-sm text-secondary">
          Adicione uma peça do catálogo para finalizar seu pedido.
        </p>
        <Button onClick={() => navigate("/catalogo")} size="lg" className="min-h-12 gap-2">
          Explorar catálogo <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  const steps = mpEnabled
    ? [
        { n: 1 as const, label: "Revisão" },
        { n: 2 as const, label: "Pagamento" },
        { n: 3 as const, label: "Confirmado" },
      ]
    : [
        { n: 1 as const, label: "Revisão" },
        { n: 3 as const, label: "Recebido" },
      ];

  return (
    <div className="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <PageSEO
        title="Finalizar Pedido"
        description="Confirme seu pedido de impressão 3D com pagamento seguro."
        path="/checkout"
        noindex
      />
      <div className="mb-8 flex flex-col items-center justify-between gap-6 md:flex-row md:items-start">
        <div className="text-center md:text-left">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {step === 1
              ? "Revise seu pedido"
              : step === 2
                ? "Escolha o pagamento"
                : "Pedido confirmado"}
          </h1>
          <p className="mt-1.5 text-sm text-secondary sm:text-base">
            {step === 1
              ? "Confira itens, cor, acabamento e confirme seu pedido."
              : step === 2
                ? "Gere o Pix e pague com segurança pelo aplicativo do seu banco."
                : "Seu pedido foi registrado com sucesso."}
          </p>
        </div>
        <nav
          aria-label="Etapas do pedido"
          className="rounded-2xl border border-border bg-surface-card p-3 sm:border-0 sm:bg-transparent sm:p-0"
        >
          <ol className="flex items-center gap-3 sm:gap-4">
            {steps.map(({ n: s, label }, idx) => (
              <Fragment key={s}>
                <li
                  aria-current={step === s ? "step" : undefined}
                  className="flex flex-col items-center gap-1.5"
                >
                  <div
                    aria-hidden="true"
                    className={`flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold transition-colors ${
                      step === s
                        ? "bg-primary text-white"
                        : step > s
                          ? "bg-buy text-white"
                          : "bg-surface-elevated text-dim"
                    }`}
                  >
                    {step > s ? <CheckCircle2 className="h-5 w-5" /> : `0${idx + 1}`}
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      step === s ? "text-primary" : step > s ? "text-buy" : "text-dim"
                    }`}
                  >
                    {label}
                  </span>
                </li>
                {idx < steps.length - 1 && (
                  <li
                    aria-hidden="true"
                    className={`mb-5 h-0.5 w-6 rounded-full sm:w-8 ${step > s ? "bg-buy" : "bg-border-strong"}`}
                  />
                )}
              </Fragment>
            ))}
          </ol>
        </nav>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 pb-32 md:grid-cols-12 md:gap-8 md:pb-0 lg:gap-10">
        <div className="order-1 md:col-span-7 lg:col-span-8">
          {step === 1 && (
            <div className="space-y-6">
              <section className="space-y-4">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Package className="h-4 w-4" /> Itens do pedido
                </h2>

                <div className="space-y-3">
                  {items.map((item) => {
                    const colorHex =
                      typeof item.options?.colorHex === "string" ? item.options.colorHex : null;
                    const materialLabel =
                      typeof item.options?.material === "string" ? item.options.material : null;
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-card p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          {item.image && (
                            <img
                              src={item.image}
                              loading="lazy"
                              alt={item.name}
                              className="h-16 w-16 shrink-0 rounded-xl border border-border object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                              {item.name}
                            </p>
                            {materialLabel && (
                              <p className="mt-1 flex items-center gap-1.5 text-xs text-dim">
                                {colorHex && (
                                  <span
                                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-border-strong"
                                    style={{ backgroundColor: colorHex }}
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="truncate">{materialLabel}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3 sm:border-t-0 sm:pt-0">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, -1)}
                              aria-label="Diminuir quantidade"
                              className="flex h-11 w-11 items-center justify-center rounded-xl border border-border-strong bg-surface text-foreground hover:bg-surface-elevated"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="w-8 text-center font-mono text-sm font-bold text-foreground">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, 1)}
                              aria-label="Aumentar quantidade"
                              className="flex h-11 w-11 items-center justify-center rounded-xl border border-border-strong bg-surface text-foreground hover:bg-surface-elevated"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              aria-label="Remover produto"
                              className="ml-0.5 flex h-11 w-11 items-center justify-center rounded-xl text-dim hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="shrink-0 font-mono text-sm font-bold text-foreground sm:min-w-[84px] sm:text-right">
                            {(item.price * item.quantity).toLocaleString("pt-BR", {
                              style: "currency",
                              currency: "BRL",
                            })}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {!mpEnabled && (
                <div className="flex gap-3.5 rounded-2xl border border-primary/20 bg-primary/8 p-5">
                  <MessageCircle className="h-5 w-5 shrink-0 text-primary" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      Como funciona depois do pedido
                    </p>
                    <p className="text-xs leading-relaxed text-secondary">
                      Recebemos sua solicitação, confirmamos produção e entrega e enviamos as opções
                      de pagamento (Pix ou cartão). Nenhuma cobrança acontece agora.
                    </p>
                  </div>
                </div>
              )}

              {!user && (
                <div className="flex gap-3.5 rounded-2xl border border-border bg-surface-card p-5">
                  <Lock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <p className="text-xs leading-relaxed text-secondary">
                    Entre com sua conta Google para salvar e acompanhar o pedido em{" "}
                    <span className="font-semibold text-foreground">Meus Pedidos</span>.
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  variant="outline"
                  className="min-h-12 flex-1 rounded-xl"
                  onClick={() => navigate("/catalogo")}
                >
                  Continuar comprando
                </Button>
                <Button
                  size="lg"
                  loading={loading || authLoading}
                  className="hidden min-h-12 flex-[2] gap-2 rounded-xl md:inline-flex"
                  onClick={handleCompleteOrder}
                >
                  {user ? "Confirmar pedido" : "Entrar e continuar"}{" "}
                  <ArrowRight className="h-5 w-5" />
                </Button>
              </div>
            </div>
          )}

          {step === 2 && mpEnabled && (
            <PixPaymentStep
              payment={pixData}
              loading={loading || paymentLoading}
              onBack={() => setStep(1)}
              onGenerate={handleProcessPayment}
              onCopy={copyPixCode}
              onTrackOrder={() => {
                clearCart();
                navigate("/meus-pedidos");
              }}
              remoteStatus={paymentStatusRealtime.paymentStatus}
              connectionUnstable={paymentStatusRealtime.connectionState === "reconnecting"}
              error={paymentError}
            />
          )}

          {step === 3 && (
            <div className="flex flex-col items-center py-12 text-center">
              <div className="mb-8 flex h-24 w-24 items-center justify-center rounded-3xl bg-buy text-white shadow-lg">
                <CheckCircle2 className="h-12 w-12" />
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
                {mpEnabled ? "Pagamento confirmado" : "Pedido registrado"}
              </h2>
              <p className="mt-4 max-w-md text-base text-secondary">
                Seu pedido{" "}
                <span className="font-mono font-bold text-primary">
                  #{createdOrderId?.slice(0, 10).toUpperCase()}
                </span>{" "}
                foi {mpEnabled ? "pago e " : ""}registrado com sucesso.
              </p>
              <p className="mb-8 mt-2 max-w-md text-sm text-secondary">
                {mpEnabled
                  ? "Acompanhe cada etapa em Meus Pedidos."
                  : "Entraremos em contato para combinar pagamento e entrega. Acompanhe pelo WhatsApp ou em Meus Pedidos."}
              </p>
              <div className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
                <Button
                  variant="outline"
                  className="min-h-12 flex-1 rounded-xl"
                  onClick={() => navigate("/meus-pedidos")}
                >
                  Acompanhar pedido
                </Button>
                <Button className="min-h-12 flex-1 rounded-xl" onClick={() => navigate("/")}>
                  Voltar ao início
                </Button>
              </div>
            </div>
          )}
        </div>

        <aside className="order-2 md:col-span-5 md:sticky md:top-24 lg:col-span-4">
          <div className="rounded-3xl border border-border bg-surface-card p-5 sm:p-7">
            <h2 className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <Package className="h-4 w-4" /> Resumo do pedido
            </h2>
            <div className="space-y-3 text-sm text-secondary">
              <div className="flex justify-between">
                <span>Itens</span>
                <span className="font-mono font-semibold text-foreground">
                  {items.reduce((sum, item) => sum + item.quantity, 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Entrega</span>
                <span className="font-medium text-foreground">A combinar</span>
              </div>
              <div className="flex justify-between">
                <span>Pagamento</span>
                <span className="font-medium text-foreground">
                  {mpEnabled ? "Pix (Mercado Pago)" : "Após confirmação"}
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t border-border pt-5">
              {confirmedTotals && (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-secondary">
                    <span>Subtotal</span>
                    <span className="font-mono">
                      {confirmedTotals.subtotal.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </span>
                  </div>
                  {confirmedTotals.discount > 0 && (
                    <div className="flex justify-between font-medium text-buy">
                      <span>Desconto no Pix</span>
                      <span className="font-mono">
                        −
                        {confirmedTotals.discount.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </span>
                    </div>
                  )}
                </div>
              )}
              <div className="pt-2">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-dim">
                  Total
                </p>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-base font-semibold text-dim">R$</span>
                  <p className="font-mono text-4xl font-bold leading-none text-foreground">
                    {checkoutTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </p>
                </div>
                {!mpEnabled && (
                  <p className="mt-3 text-xs leading-relaxed text-dim">
                    Nenhum pagamento será cobrado ao enviar esta solicitação.
                  </p>
                )}
              </div>
            </div>
          </div>
        </aside>

        {step === 1 && (
          <div className="fixed inset-x-0 bottom-0 z-[50] border-t border-border bg-surface-card px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] md:hidden">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-dim">Total</p>
                <p className="font-mono text-2xl font-bold text-foreground">
                  {total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </p>
              </div>
              <Button
                onClick={handleCompleteOrder}
                loading={loading || authLoading}
                className="min-h-12 rounded-xl px-6 text-sm font-semibold"
              >
                {user ? "Confirmar pedido" : "Entrar"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
