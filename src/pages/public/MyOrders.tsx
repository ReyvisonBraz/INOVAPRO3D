import { OrderItemThumb } from "../../components/ui/OrderItemThumb";
import { useEffect, useRef, useState } from "react";
import { PageSEO } from "../../components/seo/PageSEO";
import { collection, query, where, onSnapshot, orderBy } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../../services/firebase";
import { useAuth } from "../../contexts/AuthContext";
import { toast } from "sonner";
import {
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Printer,
  History,
  Truck,
  Layers,
  ListTodo,
  Wallet,
  Zap,
  XCircle,
  Scissors,
  PackageCheck,
  MessageCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "../../components/ui/Button";
import { Link } from "react-router-dom";
import { formatBRL } from "../../lib/pricing";
import {
  CUSTOMER_PRODUCTION_LABELS,
  derivePaymentSummary,
  PRODUCTION_STAGE_COLORS,
} from "../../lib/paymentState";
import type { Order, OrderItem, OrderStatus } from "../../types/domain";

const PROGRESS_STEPS = [
  { label: "Recebido" },
  { label: "Na fila" },
  { label: "Em produção" },
  { label: "Pronto / Envio" },
  { label: "Entregue" },
];

function getProgressStepIndex(status: OrderStatus): number {
  switch (status) {
    case "PENDING_PAYMENT":
    case "PAID":
      return 0;
    case "QUEUE":
      return 1;
    case "SLICING":
    case "PRINTING":
    case "FINISHING":
      return 2;
    case "READY":
    case "SHIPPED":
      return 3;
    case "COMPLETED":
      return 4;
    case "CANCELED":
      return -1;
    default:
      return 0;
  }
}

function getStatusIcon(status: OrderStatus) {
  switch (status) {
    case "PENDING_PAYMENT":
      return <Wallet className="h-4 w-4" />;
    case "PAID":
      return <CheckCircle2 className="h-4 w-4" />;
    case "QUEUE":
      return <ListTodo className="h-4 w-4" />;
    case "SLICING":
      return <Scissors className="h-4 w-4" />;
    case "PRINTING":
      return <Zap className="h-4 w-4" />;
    case "FINISHING":
      return <Layers className="h-4 w-4" />;
    case "READY":
      return <PackageCheck className="h-4 w-4" />;
    case "SHIPPED":
      return <Truck className="h-4 w-4" />;
    case "COMPLETED":
      return <CheckCircle2 className="h-4 w-4" />;
    case "CANCELED":
      return <XCircle className="h-4 w-4" />;
    default:
      return <AlertCircle className="h-4 w-4" />;
  }
}

export default function MyOrders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const prevStatusesRef = useRef<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "orders"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc"),
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const updated = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Order);
        const prev = prevStatusesRef.current;
        updated.forEach((order) => {
          if (prev[order.id] && prev[order.id] !== order.status) {
            const label = CUSTOMER_PRODUCTION_LABELS[order.status] ?? order.status;
            toast.info(`Pedido #${order.id.slice(0, 8).toUpperCase()} atualizado: ${label}`);
          }
        });
        prevStatusesRef.current = Object.fromEntries(updated.map((o) => [o.id, o.status]));
        setOrders(updated);
        setLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, "orders");
        setLoading(false);
      },
    );
    return unsub;
  }, [user]);

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-4 p-20 text-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <span className="text-xs font-semibold text-white/60">Carregando seus pedidos...</span>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 py-10 sm:px-6 lg:px-10">
      <PageSEO
        title="Meus Pedidos"
        description="Acompanhe seus pedidos em tempo real: fila, impressão, acabamento, envio e entrega."
        path="/meus-pedidos"
        noindex
      />
      <div className="mb-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2.5 text-primary">
            <History className="h-5 w-5" />
            <span className="text-xs font-semibold">Acompanhamento de pedidos</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Meus Pedidos
          </h1>
          <p className="mt-2 text-sm text-white/60 sm:text-base">
            Veja o andamento da produção e a situação do pagamento de cada pedido.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-[120px] rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-center">
            <p className="text-xs font-medium text-white/50">Em andamento</p>
            <p className="mt-1 font-display text-2xl font-bold text-primary">
              {orders.filter((o) => o.status !== "COMPLETED" && o.status !== "CANCELED").length}
            </p>
          </div>
          <div className="min-w-[120px] rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-center">
            <p className="text-xs font-medium text-white/50">Entregues</p>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {orders.filter((o) => o.status === "COMPLETED").length}
            </p>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {orders.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-20 text-center"
          >
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-white/10 bg-white/5">
              <Printer className="h-8 w-8 text-white/40" />
            </div>
            <h2 className="font-display text-2xl font-bold text-white">Nenhum pedido ainda</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-white/55">
              Explore o catálogo para escolher peças prontas ou solicite um orçamento sob medida.
            </p>
            <Link to="/catalogo" className="mt-6 inline-block">
              <Button size="lg" className="h-12 gap-2 rounded-xl px-6 text-sm font-semibold">
                Ver catálogo <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {orders.map((order) => {
              const payment = derivePaymentSummary(order);
              const currentStep = getProgressStepIndex(order.status);
              const isCanceled = order.status === "CANCELED";
              const progressPct =
                currentStep >= 0
                  ? Math.max(0, Math.min(currentStep / (PROGRESS_STEPS.length - 1), 1)) * 100
                  : 0;

              return (
                <article
                  key={order.id}
                  className="rounded-3xl border border-white/10 bg-[#0e121a] p-5 sm:p-7"
                >
                  <div className="flex flex-col justify-between gap-6 md:flex-row">
                    <div className="min-w-0 flex-1 space-y-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-white/75">
                          #{order.id.slice(0, 10).toUpperCase()}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${PRODUCTION_STAGE_COLORS[order.status]}`}
                        >
                          {getStatusIcon(order.status)}
                          {CUSTOMER_PRODUCTION_LABELS[order.status] ?? order.status}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-semibold ${payment.badgeClassName}`}
                        >
                          {payment.customerLabel}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {order.items.map((item: OrderItem, i: number) => {
                          const material = item.options?.material || item.materialId;
                          return (
                            <div
                              key={i}
                              className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3"
                            >
                              <OrderItemThumb
                                src={item.image}
                                name={item.name}
                                decorative
                                className="h-14 w-14 rounded-xl border border-white/10"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-white sm:text-base">
                                  {item.name}
                                </p>
                                <p className="mt-0.5 text-xs text-white/55">
                                  Qtd: {item.quantity}
                                  {material ? ` · ${material}` : ""}
                                  {!material ? " · Sob encomenda · 2 a 5 dias úteis" : ""}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col justify-between gap-4 md:min-w-[200px] md:items-end">
                      <div className="md:text-right">
                        <p className="text-xs font-medium text-white/50">Total do pedido</p>
                        <p className="mt-1 font-display text-2xl font-bold tabular-nums text-white sm:text-3xl">
                          {formatBRL(order.total || 0)}
                        </p>
                        {payment.isPartial && (
                          <p className="mt-1 text-xs text-sky-300">
                            Recebido: {formatBRL(payment.paidAmount)} · Saldo:{" "}
                            {formatBRL(payment.balanceDue)}
                          </p>
                        )}
                      </div>

                      <Link
                        to="/conhecimento"
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-white/85 transition hover:bg-white/[0.09] hover:text-white"
                      >
                        <MessageCircle className="h-4 w-4" /> Falar com suporte
                      </Link>
                    </div>
                  </div>

                  {/* Production progress */}
                  <div className="mt-7 border-t border-white/[0.07] pt-6">
                    {isCanceled ? (
                      <div className="flex items-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-200">
                        <XCircle className="h-4 w-4 shrink-0" />
                        Este pedido foi cancelado. Caso precise de ajuda, fale com nossa equipe.
                      </div>
                    ) : (
                      <div className="relative px-2">
                        <div className="absolute left-5 right-5 top-3 h-0.5 bg-white/10" />
                        <div
                          className="absolute left-5 top-3 h-0.5 bg-blue-500 transition-all duration-500"
                          style={{ width: `calc(${progressPct}% * 0.92)` }}
                        />
                        <div className="relative flex justify-between">
                          {PROGRESS_STEPS.map((step, i) => {
                            const done = i < currentStep;
                            const active = i === currentStep;
                            return (
                              <div key={step.label} className="flex flex-col items-center gap-2">
                                <div
                                  className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                                    done
                                      ? "border-blue-500 bg-blue-500"
                                      : active
                                        ? "border-blue-400 bg-blue-500/25"
                                        : "border-white/15 bg-[#0e121a]"
                                  }`}
                                >
                                  {done ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                                  ) : active ? (
                                    <span className="h-2 w-2 rounded-full bg-blue-300" />
                                  ) : null}
                                </div>
                                <span
                                  className={`text-center text-[11px] font-medium ${
                                    done || active ? "text-white/85" : "text-white/35"
                                  }`}
                                >
                                  {step.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {order.trackingCode &&
                    order.status !== "PENDING_PAYMENT" &&
                    order.status !== "CANCELED" && (
                      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
                            <Truck className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="text-xs font-medium text-white/50">Código de rastreio</p>
                            <p className="font-mono text-sm font-bold text-white">
                              {order.trackingCode}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          className="min-h-10 gap-2 border-white/15 text-xs font-semibold"
                          onClick={() =>
                            window.open(
                              "https://rastreamento.correios.com.br/app/index.php",
                              "_blank",
                              "noopener,noreferrer",
                            )
                          }
                        >
                          Acompanhar envio <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                </article>
              );
            })}
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
