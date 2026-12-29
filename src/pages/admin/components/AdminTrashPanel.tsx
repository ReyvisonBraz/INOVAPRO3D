import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";
import { toJsDate } from "../../../lib/utils";
import type { TrashEntry } from "../../../types/domain";
import { AdminEmptyState, AdminMetric, AdminSectionHeader } from "./AdminPrimitives";

interface Props {
  items: TrashEntry[];
  blocked: boolean;
  onRestore: (entry: TrashEntry) => void;
  onDeletePermanently: (entry: TrashEntry) => void;
}

const COLLECTION_LABELS: Record<string, string> = {
  orders: "Pedido",
  quotes: "Orçamento",
  products: "Produto",
  categories: "Categoria",
  materials: "Material",
  customers: "Cliente",
  tickets: "Ticket",
  faqs: "FAQ",
  showcase: "Vitrine",
  coupons: "Cupom",
};

function deletedDate(entry: TrashEntry): string {
  const parsed = toJsDate(entry.deletedAt);
  return parsed ? parsed.toLocaleString("pt-BR") : "Agora";
}

export default function AdminTrashPanel({ items, blocked, onRestore, onDeletePermanently }: Props) {
  return (
    <div className="space-y-4">
      <AdminSectionHeader
        eyebrow="Segurança"
        title="Lixeira"
        description="Restaure exclusões acidentais ou remova definitivamente após a conferência."
      />

      {blocked && (
        <div className="flex gap-3 rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            As regras da coleção <strong>trash</strong> ainda precisam ser publicadas no Firebase.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminMetric
          label="Itens na lixeira"
          value={items.length}
          tone={items.length ? "warning" : "default"}
        />
        <AdminMetric
          label="Pedidos"
          value={items.filter((item) => item.sourceCollection === "orders").length}
        />
        <AdminMetric
          label="Orçamentos"
          value={items.filter((item) => item.sourceCollection === "quotes").length}
        />
        <AdminMetric
          label="Outros registros"
          value={
            items.filter((item) => !["orders", "quotes"].includes(item.sourceCollection)).length
          }
        />
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {items.map((entry) => (
          <article
            key={entry.id}
            className="space-y-3 rounded-2xl border border-white/10 bg-[#0e121a] p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-blue-300">
                  {COLLECTION_LABELS[entry.sourceCollection] || entry.sourceCollection}
                </span>
                <p className="mt-0.5 truncate text-sm font-semibold text-white">{entry.label}</p>
                <p className="font-mono text-xs text-white/45">#{entry.originalId.slice(0, 10)}</p>
              </div>
              <span className="shrink-0 text-xs text-white/50">{deletedDate(entry)}</span>
            </div>
            <p className="text-xs text-white/50">
              Excluído por: {entry.deletedBy || "Administrador"}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onRestore(entry)}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/12 px-3 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-600 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" /> Restaurar
              </button>
              <button
                type="button"
                onClick={() => onDeletePermanently(entry)}
                title="Excluir permanentemente"
                aria-label={`Excluir permanentemente ${entry.label}`}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-500/12 text-red-300 transition hover:bg-red-600 hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </article>
        ))}
        {!blocked && items.length === 0 && (
          <div className="admin-panel">
            <AdminEmptyState
              title="A lixeira está vazia"
              description="Itens removidos pelo painel aparecerão aqui para restauração."
            />
          </div>
        )}
      </div>

      {/* Desktop table */}
      <div className="admin-table-wrap hidden overflow-x-auto no-scrollbar md:block">
        <table className="admin-table min-w-[720px]">
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Item</th>
              <th>Excluído em</th>
              <th>Excluído por</th>
              <th className="text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {items.map((entry) => (
              <tr key={entry.id}>
                <td className="text-xs font-semibold text-blue-300">
                  {COLLECTION_LABELS[entry.sourceCollection] || entry.sourceCollection}
                </td>
                <td>
                  <p className="max-w-[280px] truncate text-sm font-semibold text-white/85">
                    {entry.label}
                  </p>
                  <p className="font-mono text-xs text-white/45">
                    #{entry.originalId.slice(0, 10)}
                  </p>
                </td>
                <td className="text-xs text-white/55">{deletedDate(entry)}</td>
                <td className="max-w-[180px] truncate text-xs text-white/50">
                  {entry.deletedBy || "Administrador"}
                </td>
                <td>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onRestore(entry)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-500/12 px-3 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-600 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restaurar
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePermanently(entry)}
                      title="Excluir permanentemente"
                      aria-label={`Excluir permanentemente ${entry.label}`}
                      className="grid h-9 w-9 place-items-center rounded-lg bg-red-500/12 text-red-300 transition hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!blocked && items.length === 0 && (
              <tr>
                <td colSpan={5} className="p-0">
                  <AdminEmptyState
                    title="A lixeira está vazia"
                    description="Itens removidos pelo painel aparecerão aqui para restauração."
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
