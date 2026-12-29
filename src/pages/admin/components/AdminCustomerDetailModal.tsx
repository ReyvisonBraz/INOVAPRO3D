import { Edit, Mail, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { matchesCustomerOrder } from "../../../lib/adminLogic";
import {
  derivePaymentSummary,
  PRODUCTION_STAGE_COLORS,
  PRODUCTION_STAGE_LABELS,
} from "../../../lib/paymentState";
import { toJsDate } from "../../../lib/utils";
import type { Customer, Order } from "../../../types/domain";
import { AdminModal } from "./AdminModal";

interface AdminCustomerDetailModalProps {
  customer: Customer;
  orders: Order[];
  onClose: () => void;
  onEdit: (customer: Customer) => void;
  onSelectOrder: (order: Order) => void;
  onEmail: (email: string) => void;
  onDelete: (id: string) => void;
}

export function AdminCustomerDetailModal({
  customer,
  orders,
  onClose,
  onEdit,
  onSelectOrder,
  onEmail,
  onDelete,
}: AdminCustomerDetailModalProps) {
  const customerOrders = orders.filter((order) => matchesCustomerOrder(customer, order));

  return (
    <AdminModal
      onClose={onClose}
      size="xl"
      eyebrow="Ficha do cliente"
      title={customer.name || "Cliente"}
      description={[customer.email, customer.whatsapp || customer.phone]
        .filter(Boolean)
        .join(" · ")}
      closeLabel="Fechar detalhes do cliente"
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            type="button"
            onClick={() => onEdit(customer)}
            className="min-h-11 rounded-xl px-5 text-xs font-semibold"
          >
            <Edit className="h-4 w-4" /> Editar cliente
          </Button>
          {customer.email && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onEmail(customer.email || "")}
              className="min-h-11 rounded-xl border-white/12 px-5 text-xs font-semibold text-white/85 hover:bg-white/[0.06]"
            >
              <Mail className="h-4 w-4" /> Enviar email
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onDelete(customer.id)}
            className="min-h-11 rounded-xl border-red-500/30 px-5 text-xs font-semibold text-red-300 hover:bg-red-600 hover:text-white sm:ml-auto"
          >
            <Trash2 className="h-4 w-4" /> Excluir cliente
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Histórico de pedidos ({customerOrders.length})
          </h3>
        </div>

        <div className="space-y-3">
          {customerOrders.map((order) => {
            const payment = derivePaymentSummary(order);
            const created = toJsDate(order.createdAt);
            return (
              <div
                key={order.id}
                className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 transition hover:bg-white/[0.05] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-white/75">
                    #{order.id.slice(0, 12)}
                  </p>
                  <p className="mt-0.5 text-xs text-white/55">
                    {created ? created.toLocaleDateString("pt-BR") : "Sem data"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-medium ${PRODUCTION_STAGE_COLORS[order.status]}`}
                  >
                    {PRODUCTION_STAGE_LABELS[order.status]}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-medium ${payment.badgeClassName}`}
                  >
                    {payment.shortLabel}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
                  <p className="font-mono text-sm font-bold text-blue-300">
                    R$ {(order.total || 0).toFixed(2)}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectOrder(order)}
                    className="inline-flex min-h-10 items-center rounded-lg border border-white/12 px-3 text-xs font-semibold text-white/80 transition hover:bg-white/[0.08] hover:text-white"
                  >
                    Ver detalhes
                  </button>
                </div>
              </div>
            );
          })}

          {customerOrders.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/12 py-12 text-center text-sm text-white/50">
              Nenhum pedido vinculado a este cliente.
            </div>
          )}
        </div>
      </div>
    </AdminModal>
  );
}
