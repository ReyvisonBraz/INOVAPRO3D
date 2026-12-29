import { memo, type Dispatch, type FC, type FormEvent, type SetStateAction } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import type { FAQ } from "../../../types/domain";
import { AdminModal } from "./AdminModal";

interface AdminFAQPanelProps {
  faqs: FAQ[];
  onDeleteFAQ: (id: string) => void;
  onAddFAQ: () => void;
  isAddingFAQ: boolean;
  newFAQ: { question: string; answer: string };
  setNewFAQ: Dispatch<SetStateAction<{ question: string; answer: string }>>;
  onFAQSubmit: (e: FormEvent) => void;
  setIsAddingFAQ: Dispatch<SetStateAction<boolean>>;
}

const AdminFAQPanel: FC<AdminFAQPanelProps> = memo(
  ({
    faqs,
    onDeleteFAQ,
    onAddFAQ,
    isAddingFAQ,
    newFAQ,
    setNewFAQ,
    onFAQSubmit,
    setIsAddingFAQ,
  }) => {
    return (
      <>
        <motion.div
          key="faqs"
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-5">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white">Central de dúvidas</h3>
              <p className="mt-0.5 text-xs text-white/55">Base de conhecimento do cliente</p>
            </div>
            <Button
              onClick={onAddFAQ}
              className="min-h-11 shrink-0 gap-2 whitespace-nowrap rounded-xl px-4 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" /> Nova resposta
            </Button>
          </div>
          <div className="space-y-3">
            {faqs.map((f) => (
              <div
                key={f.id}
                className="rounded-2xl border border-white/10 bg-surface-card p-5 transition-colors hover:border-white/20"
              >
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="h-2 w-2 shrink-0 rounded-full bg-blue-400" />
                    <h4 className="text-sm font-semibold text-white">{f.question}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteFAQ(f.id)}
                    aria-label={`Excluir FAQ ${f.question}`}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white/45 transition hover:bg-red-500/15 hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-sm leading-relaxed text-white/65">{f.answer}</p>
              </div>
            ))}
            {faqs.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/12 py-16 text-center text-sm text-white/50">
                Nenhum FAQ cadastrado até o momento.
              </div>
            )}
          </div>
        </motion.div>

        <AdminModal
          open={isAddingFAQ}
          onClose={() => setIsAddingFAQ(false)}
          size="md"
          eyebrow="Central de ajuda"
          title="Novo FAQ"
          closeLabel="Fechar formulário de FAQ"
          footer={
            <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddingFAQ(false)}
                className="min-h-11 rounded-xl border-white/12 px-4 text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                form="faq-form"
                className="min-h-11 rounded-xl px-5 text-xs font-semibold"
              >
                Publicar resposta
              </Button>
            </div>
          }
        >
          <form id="faq-form" onSubmit={onFAQSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-white/80">Pergunta</label>
              <input
                required
                value={newFAQ.question}
                onChange={(e) => setNewFAQ({ ...newFAQ, question: e.target.value })}
                placeholder="Ex: Como rastrear meu pedido?"
                className="admin-input min-h-11 w-full"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-white/80">
                Resposta detalhada
              </label>
              <textarea
                required
                rows={5}
                value={newFAQ.answer}
                onChange={(e) => setNewFAQ({ ...newFAQ, answer: e.target.value })}
                placeholder="Descreva a solução completa aqui..."
                className="admin-input w-full resize-none leading-relaxed"
              />
            </div>
          </form>
        </AdminModal>
      </>
    );
  },
);

export default AdminFAQPanel;
