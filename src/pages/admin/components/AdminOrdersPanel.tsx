import { OrderItemThumb } from "../../../components/ui/OrderItemThumb";
import { memo, type FC, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { cn, toJsDate } from "../../../lib/utils";
import { formatBRL } from "../../../lib/pricing";
import {
  derivePaymentSummary,
  getNextProductionStage,
  PRODUCTION_STAGE_COLORS,
  PRODUCTION_STAGE_LABELS,
} from "../../../lib/paymentState";
import {
  ArrowRight,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Columns,
  Copy,
  Factory,
  Plus,
  Search,
  SlidersHorizontal,
  Square,
  Table,
  Trash2,
  XCircle,
} from "lucide-react";
import type { Order, OrderStatus, TrashEntry } from "../../../types/domain";
import { PRODUCTION_STAGES } from "../adminConfig";
import { AdminSectionHeader } from "./AdminPrimitives";
import AdminModuleTrash from "./AdminModuleTrash";

type SortField = "createdAt" | "total" | "userName" | "status";
type SortDir = "asc" | "desc";
type ViewMode = "table" | "kanban" | "shopfloor";

function SortIcon({
  field,
  sortField,
  sortDir,
}: {
  field: SortField;
  sortField: SortField;
  sortDir: SortDir;
}) {
  if (sortField !== field) return null;
  return sortDir === "asc" ? (
    <ChevronUp className="h-3.5 w-3.5" />
  ) : (
    <ChevronDown className="h-3.5 w-3.5" />
  );
}

interface AdminOrdersPanelProps {
  orders: Order[];
  searchTerm: string;
  onSelectOrder: (order: Order) => void;
  onCancelOrder: (order: Order) => void;
  onCancelOrders?: (orders: Order[]) => void;
  onDeleteOrder: (order: Order) => void;
  onDeleteOrders: (orders: Order[]) => void;
  onUpdateStatus: (orderId: string, newStatus: string) => void;
  onCreateManual: () => void;
  trashItems: TrashEntry[];
  trashBlocked?: boolean;
  onRestoreTrash: (entry: TrashEntry) => void;
  onDeleteTrashPermanently: (entry: TrashEntry) => void;
  onEmptyTrash: () => void;
}

const FILTER_STATUSES: (OrderStatus | "ALL")[] = [
  "ALL",
  "PENDING_PAYMENT",
  "QUEUE",
  "SLICING",
  "PRINTING",
  "FINISHING",
  "READY",
  "SHIPPED",
  "COMPLETED",
  "CANCELED",
];

function primaryItemName(order: Order): string {
  return order.items?.[0]?.name || order.items?.[0]?.fileName || "Pedido personalizado";
}

function CopyProtocolButton({ id }: { id: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void navigator.clipboard
          ?.writeText(id)
          .then(() => toast.success("Protocolo copiado!"))
          .catch(() => toast.error("Não foi possível copiar."));
      }}
      className="inline-flex h-7 items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-1.5 font-mono text-[11px] text-white/55 transition hover:border-blue-400/35 hover:text-white"
      title={`Copiar protocolo ${id}`}
      aria-label={`Copiar protocolo ${id.slice(0, 8)}`}
    >
      #{id.slice(0, 8)}
      <Copy className="h-3 w-3" />
    </button>
  );
}

const AdminOrdersPanel: FC<AdminOrdersPanelProps> = memo(
  ({
    orders,
    searchTerm,
    onSelectOrder,
    onCancelOrder,
    onCancelOrders,
    onDeleteOrder,
    onDeleteOrders,
    onUpdateStatus,
    onCreateManual,
    trashItems,
    trashBlocked = false,
    onRestoreTrash,
    onDeleteTrashPermanently,
    onEmptyTrash,
  }) => {
    const [viewMode, setViewMode] = useState<ViewMode>("table");
    const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
    const [sortField, setSortField] = useState<SortField>("createdAt");
    const [sortDir, setSortDir] = useState<SortDir>("desc");
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [localSearch, setLocalSearch] = useState("");
    const [dragOverStage, setDragOverStage] = useState<string | null>(null);
    const [showTrash, setShowTrash] = useState(false);

    const filteredOrders = useMemo(() => {
      let result = [...orders];

      if (statusFilter !== "ALL") {
        result = result.filter((o) => o.status === statusFilter);
      } else if (viewMode === "shopfloor") {
        result = result.filter((o) => o.status !== "COMPLETED" && o.status !== "CANCELED");
      }

      const term = (localSearch || searchTerm).trim().toLowerCase();
      if (term) {
        result = result.filter(
          (o) =>
            o.id.toLowerCase().includes(term) ||
            (o.userName ?? "").toLowerCase().includes(term) ||
            (o.userEmail ?? "").toLowerCase().includes(term) ||
            primaryItemName(o).toLowerCase().includes(term),
        );
      }

      result.sort((a, b) => {
        let cmp = 0;
        if (sortField === "createdAt") {
          cmp = (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0);
        } else if (sortField === "total") {
          cmp = (a.total || 0) - (b.total || 0);
        } else if (sortField === "userName") {
          cmp = (a.userName ?? "").localeCompare(b.userName ?? "");
        } else if (sortField === "status") {
          cmp = (a.status ?? "").localeCompare(b.status ?? "");
        }
        return sortDir === "asc" ? cmp : -cmp;
      });

      return result;
    }, [orders, statusFilter, viewMode, localSearch, searchTerm, sortField, sortDir]);

    const visibleKanbanStages = useMemo(
      () =>
        PRODUCTION_STAGES.filter(
          (stage) => stage.id !== "PAID" || orders.some((order) => order.status === "PAID"),
        ),
      [orders],
    );

    const toggleSelectAll = () => {
      if (selectedIds.size === filteredOrders.length) {
        setSelectedIds(new Set());
      } else {
        setSelectedIds(new Set(filteredOrders.map((o) => o.id)));
      }
    };

    const toggleSelect = (id: string) => {
      const next = new Set(selectedIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setSelectedIds(next);
    };

    const handleSort = (field: SortField) => {
      if (sortField === field) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortField(field);
        setSortDir("desc");
      }
    };

    const formatDate = (ts: unknown) => {
      const d = toJsDate(ts);
      if (!d) return "—";
      return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
    };

    return (
      <motion.div
        key="orders"
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        className="space-y-4"
      >
        <AdminSectionHeader
          eyebrow="Operação"
          title="Pedidos"
          description={`${filteredOrders.length} pedido${filteredOrders.length !== 1 ? "s" : ""}${statusFilter !== "ALL" ? ` em ${PRODUCTION_STAGE_LABELS[statusFilter]}` : viewMode === "shopfloor" ? " ativos no chão de fábrica" : " no resultado atual"}.`}
          actions={
            <>
              <div className="flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-0.5">
                {(
                  [
                    { id: "table", label: "Tabela", icon: Table },
                    { id: "kanban", label: "Kanban", icon: Columns },
                    { id: "shopfloor", label: "Chão de Fábrica", icon: Factory },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setViewMode(id)}
                    className={`flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition ${
                      viewMode === id
                        ? "bg-white/[0.1] text-white shadow-sm"
                        : "text-white/55 hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowTrash((current) => !current)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition ${
                  showTrash
                    ? "border-red-400/30 bg-red-500/15 text-red-200"
                    : "border-white/10 bg-white/[0.04] text-white/65 hover:text-white"
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" /> Lixeira ({trashItems.length})
              </button>
              <button
                type="button"
                onClick={onCreateManual}
                className="flex min-h-9 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-white transition hover:bg-primary-dark"
              >
                <Plus className="h-3.5 w-3.5" /> Novo pedido
              </button>
            </>
          }
        />

        {showTrash && (
          <AdminModuleTrash
            items={trashItems}
            itemLabel="Pedidos"
            blocked={trashBlocked}
            onRestore={onRestoreTrash}
            onDeletePermanently={onDeleteTrashPermanently}
            onEmpty={onEmptyTrash}
          />
        )}

        {/* Search + Filters */}
        <div className="admin-toolbar">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              placeholder="Buscar por peça, cliente, e-mail ou protocolo..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              className="admin-input w-full pl-9 pr-4 text-sm sm:text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:max-w-[68%]">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-white/45" />
            {FILTER_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStatusFilter(s);
                  setSelectedIds(new Set());
                }}
                className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  statusFilter === s
                    ? "border-primary/50 bg-primary/20 text-blue-200"
                    : "border-white/[0.08] bg-white/[0.03] text-white/60 hover:border-white/20 hover:text-white"
                }`}
              >
                {s === "ALL" ? "Todos" : PRODUCTION_STAGE_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        {/* Bulk actions bar */}
        <AnimatePresence>
          {viewMode === "table" && selectedIds.size > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-red-500/20 bg-red-500/[0.07] px-4 py-3"
            >
              <p className="text-xs font-semibold text-red-200">
                {selectedIds.size} selecionado{selectedIds.size !== 1 ? "s" : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="min-h-9 rounded-xl px-3 text-xs font-medium text-white/65 hover:text-white"
                >
                  Limpar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const selected = orders.filter((order) => selectedIds.has(order.id));
                    if (onCancelOrders) {
                      onCancelOrders(selected);
                    } else if (selected[0]) {
                      onCancelOrder(selected[0]);
                    }
                    setSelectedIds(new Set());
                  }}
                  className="min-h-9 rounded-xl border border-red-500/30 bg-red-500/20 px-3 text-xs font-semibold text-red-200 transition hover:bg-red-500 hover:text-white"
                >
                  Cancelar selecionados
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteOrders(orders.filter((order) => selectedIds.has(order.id)));
                    setSelectedIds(new Set());
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/20 px-3 text-xs font-semibold text-red-200 transition hover:bg-red-500 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Lixeira
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty state */}
        {filteredOrders.length === 0 && viewMode !== "kanban" && (
          <div className="admin-panel px-5 py-12 text-center sm:px-8 sm:py-16">
            <p className="text-sm font-semibold text-white/80">
              {statusFilter !== "ALL"
                ? `Nenhum pedido em "${PRODUCTION_STAGE_LABELS[statusFilter]}"`
                : viewMode === "shopfloor"
                  ? "Nenhum pedido ativo na fila de produção"
                  : "Nenhum pedido encontrado"}
            </p>
            <p className="mt-2 text-xs text-white/45">
              Ajuste os filtros ou crie um novo pedido manualmente.
            </p>
          </div>
        )}

        {/* ── TABLE VIEW ── */}
        {viewMode === "table" && filteredOrders.length > 0 && (
          <>
            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {filteredOrders.map((o) => {
                const payment = derivePaymentSummary(o);
                const firstItem = o.items?.[0];
                const itemTitle = primaryItemName(o);
                const extraCount = Math.max(0, (o.items?.length ?? 0) - 1);
                return (
                  <article
                    key={o.id}
                    className={cn(
                      "rounded-2xl border border-white/[0.08] bg-[#0e121a] p-4 space-y-3",
                      o.status === "CANCELED" && "opacity-60",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative shrink-0">
                        <OrderItemThumb
                          src={firstItem?.image}
                          name={itemTitle}
                          decorative
                          className="h-12 w-12 rounded-xl border border-white/10"
                        />
                        {extraCount > 0 && (
                          <span className="absolute -right-1.5 -top-1.5 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            +{extraCount}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">{itemTitle}</p>
                        <p className="truncate text-xs text-white/60">
                          {o.userName || "Cliente"} · {formatDate(o.createdAt)}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <CopyProtocolButton id={o.id} />
                          <span className="font-mono text-xs font-bold text-white">
                            {formatBRL(o.total || 0)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${PRODUCTION_STAGE_COLORS[o.status]}`}
                      >
                        {PRODUCTION_STAGE_LABELS[o.status]}
                      </span>
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${payment.badgeClassName}`}
                      >
                        {payment.shortLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <select
                        aria-label={`Alterar etapa do pedido ${o.id.slice(0, 8)}`}
                        value={o.status}
                        onChange={(e) => onUpdateStatus(o.id, e.target.value)}
                        className={`min-h-11 min-w-0 flex-1 cursor-pointer rounded-xl border px-3 text-xs font-semibold outline-none ${PRODUCTION_STAGE_COLORS[o.status]}`}
                      >
                        {Object.entries(PRODUCTION_STAGE_LABELS).map(([key, label]) => (
                          <option key={key} value={key} className="bg-[#0c1017] text-white">
                            {label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => onSelectOrder(o)}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-xs font-semibold text-white transition hover:bg-white/[0.12]"
                      >
                        Detalhes <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0e121a] md:block">
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full min-w-[920px] text-left">
                  <thead>
                    <tr className="border-b border-white/[0.07] text-xs font-semibold text-white/50">
                      <th className="w-10 p-4">
                        <button
                          type="button"
                          onClick={toggleSelectAll}
                          aria-label="Selecionar todos os pedidos"
                          className="text-white/50 hover:text-white"
                        >
                          {selectedIds.size === filteredOrders.length &&
                          filteredOrders.length > 0 ? (
                            <CheckSquare className="h-4 w-4 text-primary" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </th>
                      <th className="p-4">Produto / Pedido</th>
                      <th className="p-4">
                        <button
                          type="button"
                          onClick={() => handleSort("userName")}
                          className="flex items-center gap-1 hover:text-white"
                        >
                          Cliente{" "}
                          <SortIcon field="userName" sortField={sortField} sortDir={sortDir} />
                        </button>
                      </th>
                      <th className="p-4">
                        <button
                          type="button"
                          onClick={() => handleSort("total")}
                          className="flex items-center gap-1 hover:text-white"
                        >
                          Total / Pagamento{" "}
                          <SortIcon field="total" sortField={sortField} sortDir={sortDir} />
                        </button>
                      </th>
                      <th className="p-4">
                        <button
                          type="button"
                          onClick={() => handleSort("status")}
                          className="flex items-center gap-1 hover:text-white"
                        >
                          Etapa de Produção{" "}
                          <SortIcon field="status" sortField={sortField} sortDir={sortDir} />
                        </button>
                      </th>
                      <th className="p-4">
                        <button
                          type="button"
                          onClick={() => handleSort("createdAt")}
                          className="flex items-center gap-1 hover:text-white"
                        >
                          Data{" "}
                          <SortIcon field="createdAt" sortField={sortField} sortDir={sortDir} />
                        </button>
                      </th>
                      <th className="p-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => {
                      const payment = derivePaymentSummary(o);
                      const firstItem = o.items?.[0];
                      const itemTitle = primaryItemName(o);
                      const extraCount = Math.max(0, (o.items?.length ?? 0) - 1);
                      return (
                        <tr
                          key={o.id}
                          onClick={() => onSelectOrder(o)}
                          className={`cursor-pointer border-b border-white/[0.04] transition-colors hover:bg-white/[0.03] ${
                            o.status === "CANCELED" ? "opacity-55" : ""
                          }`}
                        >
                          <td
                            className="p-4"
                            onClick={(e) => {
                              e.stopPropagation();
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => toggleSelect(o.id)}
                              aria-label={`Selecionar pedido ${o.id.slice(0, 8)}`}
                              className="text-white/50 hover:text-white"
                            >
                              {selectedIds.has(o.id) ? (
                                <CheckSquare className="h-4 w-4 text-primary" />
                              ) : (
                                <Square className="h-4 w-4" />
                              )}
                            </button>
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="relative shrink-0">
                                <OrderItemThumb
                                  src={firstItem?.image}
                                  name={itemTitle}
                                  decorative
                                  className="h-11 w-11 rounded-lg border border-white/10"
                                />
                                {extraCount > 0 && (
                                  <span className="absolute -right-1.5 -top-1.5 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    +{extraCount}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="max-w-[240px] truncate text-sm font-semibold text-white">
                                  {itemTitle}
                                </p>
                                <div className="mt-1">
                                  <CopyProtocolButton id={o.id} />
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <p className="max-w-[160px] truncate text-sm font-medium text-white/85">
                              {o.userName || "Cliente"}
                            </p>
                            {o.userEmail && (
                              <p className="max-w-[160px] truncate text-xs text-white/45">
                                {o.userEmail}
                              </p>
                            )}
                          </td>
                          <td className="p-4">
                            <p className="font-mono text-sm font-bold text-white">
                              {formatBRL(o.total || 0)}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${payment.badgeClassName}`}
                              >
                                {payment.shortLabel}
                              </span>
                              {payment.isPartial && (
                                <span className="font-mono text-[11px] text-amber-300">
                                  resta {formatBRL(payment.balanceDue)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-4" onClick={(e) => e.stopPropagation()}>
                            <select
                              aria-label={`Alterar etapa do pedido ${o.id.slice(0, 8)}`}
                              value={o.status}
                              onChange={(e) => onUpdateStatus(o.id, e.target.value)}
                              className={`min-h-9 cursor-pointer rounded-lg border px-2.5 text-xs font-semibold outline-none ${PRODUCTION_STAGE_COLORS[o.status]}`}
                            >
                              {Object.entries(PRODUCTION_STAGE_LABELS).map(([key, label]) => (
                                <option key={key} value={key} className="bg-[#0c1017] text-white">
                                  {label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-4">
                            <p className="whitespace-nowrap font-mono text-xs text-white/55">
                              {formatDate(o.createdAt)}
                            </p>
                          </td>
                          <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => onSelectOrder(o)}
                                className="grid h-9 w-9 place-items-center rounded-lg text-white/55 transition hover:bg-white/[0.08] hover:text-white"
                                title="Ver detalhes"
                                aria-label="Ver detalhes do pedido"
                              >
                                <ArrowRight className="h-4 w-4" />
                              </button>
                              {o.status !== "CANCELED" && o.status !== "COMPLETED" && (
                                <button
                                  type="button"
                                  onClick={() => onCancelOrder(o)}
                                  className="grid h-9 w-9 place-items-center rounded-lg text-white/55 transition hover:bg-red-500/15 hover:text-red-300"
                                  title="Cancelar pedido"
                                  aria-label="Cancelar pedido"
                                >
                                  <XCircle className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onDeleteOrder(o)}
                                className="grid h-9 w-9 place-items-center rounded-lg text-white/55 transition hover:bg-red-500/15 hover:text-red-300"
                                title="Mover para lixeira"
                                aria-label="Mover pedido para lixeira"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* ── KANBAN VIEW ── */}
        {viewMode === "kanban" && (
          <div className="flex snap-x gap-4 overflow-x-auto pb-6 no-scrollbar">
            {visibleKanbanStages.map((stage) => {
              const stageOrders = filteredOrders.filter((o) => o.status === stage.id);
              const Icon = stage.icon;
              return (
                <div
                  key={stage.id}
                  className={cn(
                    "flex h-[68vh] min-w-[280px] flex-shrink-0 snap-start flex-col rounded-2xl border bg-[#0c1017] transition-all sm:min-w-[310px]",
                    dragOverStage === stage.id
                      ? "border-blue-400/60 bg-blue-500/[0.04]"
                      : "border-white/[0.08]",
                  )}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverStage(stage.id);
                  }}
                  onDragLeave={() => setDragOverStage(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverStage(null);
                    const orderId = e.dataTransfer.getData("text/plain");
                    if (orderId && stage.id !== orders.find((o) => o.id === orderId)?.status) {
                      onUpdateStatus(orderId, stage.id);
                    }
                  }}
                >
                  <div className="border-b border-white/[0.07] bg-white/[0.02] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-primary" />
                        <h4 className="text-xs font-semibold text-white">{stage.label}</h4>
                      </div>
                      <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-xs font-semibold tabular-nums text-white/70">
                        {stageOrders.length}
                      </span>
                    </div>
                  </div>
                  <div className="flex-1 space-y-3 overflow-y-auto p-3 no-scrollbar">
                    {stageOrders.map((o) => {
                      const payment = derivePaymentSummary(o);
                      const firstItem = o.items?.[0];
                      const itemTitle = primaryItemName(o);
                      const extraCount = Math.max(0, (o.items?.length ?? 0) - 1);
                      return (
                        <article
                          key={o.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", o.id);
                          }}
                          className="cursor-grab rounded-xl border border-white/[0.08] bg-[#131823] p-3.5 transition hover:border-blue-400/40 active:cursor-grabbing"
                        >
                          <div onClick={() => onSelectOrder(o)} className="cursor-pointer">
                            <div className="flex items-start gap-2.5">
                              <div className="relative shrink-0">
                                <OrderItemThumb
                                  src={firstItem?.image}
                                  name={itemTitle}
                                  decorative
                                  className="h-11 w-11 rounded-lg border border-white/10"
                                />
                                {extraCount > 0 && (
                                  <span className="absolute -right-1.5 -top-1.5 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    +{extraCount}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <h5 className="truncate text-sm font-semibold text-white">
                                  {itemTitle}
                                </h5>
                                <p className="truncate text-xs text-white/55">
                                  {o.userName || "Cliente"}
                                </p>
                              </div>
                            </div>
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${payment.badgeClassName}`}
                              >
                                {payment.shortLabel}
                              </span>
                              <span className="font-mono text-xs font-bold text-white">
                                {formatBRL(o.total || 0)}
                              </span>
                            </div>
                          </div>

                          <div
                            className="mt-2.5 space-y-2 border-t border-white/[0.06] pt-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              aria-label={`Alterar etapa do pedido ${o.id.slice(0, 8)}`}
                              value={o.status}
                              onChange={(e) => onUpdateStatus(o.id, e.target.value)}
                              className="min-h-9 w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 text-xs font-medium text-white/85 outline-none focus:border-blue-400"
                            >
                              {Object.entries(PRODUCTION_STAGE_LABELS).map(([key, label]) => (
                                <option key={key} value={key} className="bg-[#0b0f17] text-white">
                                  Etapa: {label}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center justify-between gap-2">
                              <CopyProtocolButton id={o.id} />
                              <div className="flex items-center gap-1">
                                {o.status !== "CANCELED" && o.status !== "COMPLETED" && (
                                  <button
                                    type="button"
                                    onClick={() => onCancelOrder(o)}
                                    className="grid h-8 w-8 place-items-center rounded-lg bg-red-500/10 text-red-300 hover:bg-red-500 hover:text-white"
                                    aria-label="Cancelar pedido"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onDeleteOrder(o)}
                                  className="grid h-8 w-8 place-items-center rounded-lg bg-red-500/10 text-red-300 hover:bg-red-500 hover:text-white"
                                  aria-label="Mover pedido para lixeira"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSelectOrder(o)}
                                  className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.06] text-white/70 hover:bg-blue-600 hover:text-white"
                                  aria-label="Ver detalhes do pedido"
                                >
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                    {stageOrders.length === 0 && (
                      <div className="py-10 text-center">
                        <p className="mx-auto w-4/5 rounded-xl border border-dashed border-white/10 p-3 text-xs text-white/40">
                          Arraste ou mova pedidos para esta etapa
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── SHOP FLOOR VIEW (Mobile / Tablet 1-touch) ── */}
        {viewMode === "shopfloor" && filteredOrders.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredOrders.map((o) => {
              const payment = derivePaymentSummary(o);
              const nextStage = getNextProductionStage(o.status);
              const firstItem = o.items?.[0];
              const itemTitle = primaryItemName(o);
              const qty = o.items?.reduce((acc, item) => acc + (item.quantity || 1), 0) ?? 1;
              return (
                <article
                  key={o.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#10151f] p-4"
                >
                  <div className="space-y-3">
                    <div
                      onClick={() => onSelectOrder(o)}
                      className="flex cursor-pointer items-start gap-3"
                    >
                      <OrderItemThumb
                        src={firstItem?.image}
                        name={itemTitle}
                        className="h-14 w-14 rounded-xl border border-white/10"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-base font-bold text-white">{itemTitle}</h3>
                        <p className="truncate text-xs text-white/60">
                          {qty}x · {o.userName || "Cliente"}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${PRODUCTION_STAGE_COLORS[o.status]}`}
                          >
                            {PRODUCTION_STAGE_LABELS[o.status]}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${payment.badgeClassName}`}
                          >
                            {payment.shortLabel}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2 text-xs text-white/70">
                      <span>{firstItem?.options?.material || firstItem?.materialId || "PLA"}</span>
                      {firstItem?.options?.infill !== undefined && (
                        <span>Infill {firstItem.options.infill}%</span>
                      )}
                      {firstItem?.options?.printTime && (
                        <span>Tempo {firstItem.options.printTime}</span>
                      )}
                      {o.materialUsages?.length ? (
                        <span>{o.materialUsages.length} filamento(s)</span>
                      ) : null}
                    </div>

                    {o.notes && (
                      <p className="line-clamp-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-100/90">
                        {o.notes}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 border-t border-white/[0.06] pt-3">
                    {nextStage && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(o.id, nextStage)}
                        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 active:scale-[0.99]"
                      >
                        Avançar → {PRODUCTION_STAGE_LABELS[nextStage]}
                      </button>
                    )}
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Alterar etapa do pedido ${o.id.slice(0, 8)}`}
                        value={o.status}
                        onChange={(e) => onUpdateStatus(o.id, e.target.value)}
                        className="min-h-11 flex-1 rounded-xl border border-white/10 bg-[#0b0f17] px-3 text-xs font-semibold text-white outline-none focus:border-blue-400"
                      >
                        {Object.entries(PRODUCTION_STAGE_LABELS).map(([key, label]) => (
                          <option key={key} value={key} className="bg-[#0b0f17] text-white">
                            {label}
                          </option>
                        ))}
                      </select>
                      <CopyProtocolButton id={o.id} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </motion.div>
    );
  },
);

export default AdminOrdersPanel;
