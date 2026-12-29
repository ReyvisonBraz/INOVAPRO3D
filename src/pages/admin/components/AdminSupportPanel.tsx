import { memo } from "react";
import { Mail } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "../../../components/ui/Button";
import { cn, toJsDate } from "../../../lib/utils";
import type { Ticket } from "../../../types/domain";
import { AdminModal } from "./AdminModal";

interface AdminSupportPanelProps {
  tickets: Ticket[];
  selectedTicket: Ticket | null;
  replyText: string;
  onSelectTicket: (t: Ticket) => void;
  onCloseTicket?: () => void;
  onReplyChange: (text: string) => void;
  onSendReply: () => void;
  onMarkResolved: (id: string) => void;
  onDeleteTicket: (id: string) => void;
}

function TicketDetailBody({
  ticket,
  replyText,
  onReplyChange,
  onSendReply,
  onMarkResolved,
  onDeleteTicket,
}: {
  ticket: Ticket;
  replyText: string;
  onReplyChange: (text: string) => void;
  onSendReply: () => void;
  onMarkResolved: (id: string) => void;
  onDeleteTicket: (id: string) => void;
}) {
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="min-w-0">
          <h4 className="truncate text-lg font-bold text-white">
            {ticket.userName || "Visitante"}
          </h4>
          {ticket.email && (
            <p className="truncate text-xs font-medium text-blue-300">{ticket.email}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="min-h-10 rounded-xl border-white/15 px-3 text-xs"
            onClick={() => onMarkResolved(ticket.id)}
          >
            Marcar resolvido
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="min-h-10 rounded-xl border-red-500/30 px-3 text-xs text-red-300 hover:bg-red-600 hover:text-white"
            onClick={() => onDeleteTicket(ticket.id)}
          >
            Excluir
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        <p className="mb-1.5 text-xs font-semibold text-white/55">Mensagem do cliente</p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/85">
          {ticket.message}
        </p>
      </div>

      <div className="mt-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-semibold text-white/80">Resposta oficial</label>
          <span className="text-xs text-white/50">Logs registrados automaticamente</span>
        </div>
        <textarea
          className="admin-input w-full resize-none"
          rows={4}
          value={replyText}
          onChange={(e) => onReplyChange(e.target.value)}
          placeholder="Digite sua resposta oficial aqui..."
        />
        <Button
          className="min-h-12 w-full gap-2 rounded-xl text-xs font-semibold"
          onClick={onSendReply}
        >
          <Mail className="h-4 w-4" /> Enviar resposta
        </Button>
      </div>
    </div>
  );
}

const AdminSupportPanel = memo(
  ({
    tickets,
    selectedTicket,
    replyText,
    onSelectTicket,
    onCloseTicket,
    onReplyChange,
    onSendReply,
    onMarkResolved,
    onDeleteTicket,
  }: AdminSupportPanelProps) => {
    const formatDate = (value: unknown) => {
      const parsed = toJsDate(value);
      return parsed ? parsed.toLocaleDateString("pt-BR") : "Sem data";
    };

    return (
      <>
        <motion.div
          key="support"
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-6"
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* TICKETS LIST */}
            <div className="space-y-4 lg:col-span-1">
              <h3 className="text-sm font-bold text-white">
                Tickets de entrada ({tickets.length})
              </h3>
              <div className="space-y-2.5 lg:max-h-[70vh] lg:overflow-y-auto lg:pr-1">
                {tickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTicket(t)}
                    className={cn(
                      "min-h-14 w-full rounded-2xl border p-4 text-left transition-all",
                      selectedTicket?.id === t.id
                        ? "border-blue-500 bg-blue-600 shadow-lg shadow-blue-500/20"
                        : "border-white/10 bg-white/[0.035] hover:bg-white/[0.07]",
                    )}
                  >
                    <div className="mb-1.5 flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          selectedTicket?.id === t.id
                            ? "bg-white/20 text-white"
                            : t.status === "RESOLVIDO"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-blue-500/15 text-blue-300",
                        )}
                      >
                        {t.status || "ABERTO"}
                      </span>
                      <span
                        className={cn(
                          "text-xs font-medium",
                          selectedTicket?.id === t.id ? "text-white/80" : "text-white/55",
                        )}
                      >
                        {formatDate(t.createdAt)}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "truncate text-sm font-semibold",
                        selectedTicket?.id === t.id ? "text-white" : "text-white/90",
                      )}
                    >
                      {t.userName || "Visitante"}
                    </p>
                    <p
                      className={cn(
                        "mt-0.5 line-clamp-1 text-xs",
                        selectedTicket?.id === t.id ? "text-white/80" : "text-white/55",
                      )}
                    >
                      {t.message}
                    </p>
                  </button>
                ))}
                {tickets.length === 0 && (
                  <p className="rounded-2xl border border-dashed border-white/10 py-10 text-center text-xs text-white/50">
                    Nenhuma mensagem no momento.
                  </p>
                )}
              </div>
            </div>

            {/* DESKTOP RESPONSE PANEL */}
            <div className="hidden lg:col-span-2 lg:block">
              {selectedTicket ? (
                <div className="flex min-h-[480px] flex-col rounded-2xl border border-white/10 bg-surface-card p-6">
                  <TicketDetailBody
                    ticket={selectedTicket}
                    replyText={replyText}
                    onReplyChange={onReplyChange}
                    onSendReply={onSendReply}
                    onMarkResolved={onMarkResolved}
                    onDeleteTicket={onDeleteTicket}
                  />
                </div>
              ) : (
                <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/12 text-white/40">
                  <Mail className="mb-3 h-12 w-12 opacity-40" />
                  <p className="text-xs font-semibold">Selecione um ticket para responder</p>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* MOBILE RESPONSE MODAL */}
        {selectedTicket && (
          <div className="lg:hidden">
            <AdminModal
              open
              onClose={() => onCloseTicket?.()}
              size="lg"
              eyebrow="Suporte ao cliente"
              title={selectedTicket.userName || "Visitante"}
              description={formatDate(selectedTicket.createdAt)}
              closeLabel="Fechar ticket"
            >
              <TicketDetailBody
                ticket={selectedTicket}
                replyText={replyText}
                onReplyChange={onReplyChange}
                onSendReply={onSendReply}
                onMarkResolved={onMarkResolved}
                onDeleteTicket={onDeleteTicket}
              />
            </AdminModal>
          </div>
        )}
      </>
    );
  },
);

export default AdminSupportPanel;
