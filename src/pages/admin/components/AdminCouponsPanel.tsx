import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { Plus, Tag, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import type { Coupon } from "../../../types/domain";
import type { NewCouponForm } from "../hooks/useCouponAdmin";
import { toJsDate } from "../../../lib/utils";
import { AdminModal } from "./AdminModal";

interface Props {
  coupons: Coupon[];
  isAdding: boolean;
  form: NewCouponForm;
  setForm: (f: NewCouponForm) => void;
  onOpen: () => void;
  onCreate: () => void;
  onToggle: (c: Coupon) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-white/80">{label}</label>
      {children}
    </div>
  );
}

const inputCls = "admin-input min-h-11 w-full";

export function AdminCouponsPanel({
  coupons,
  isAdding,
  form,
  setForm,
  onOpen,
  onCreate,
  onToggle,
  onDelete,
  onClose,
}: Props) {
  const set = (k: keyof NewCouponForm) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onCreate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">Cupons</h2>
          <p className="mt-1 text-xs text-white/55">{coupons.length} cupom(ns) cadastrado(s)</p>
        </div>
        <Button onClick={onOpen} className="min-h-11 rounded-xl px-4 text-xs font-semibold">
          <Plus className="h-4 w-4" /> Novo cupom
        </Button>
      </div>

      {/* Modal Form */}
      <AdminModal
        open={isAdding}
        onClose={onClose}
        size="md"
        eyebrow="Promoções"
        title="Novo cupom"
        description="Defina o código, regra de desconto e validade."
        closeLabel="Fechar formulário de cupom"
        footer={
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="min-h-11 rounded-xl border-white/12 px-4 text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="coupon-form"
              className="min-h-11 rounded-xl px-5 text-xs font-semibold"
            >
              Criar cupom
            </Button>
          </div>
        }
      >
        <form id="coupon-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Código *">
              <input
                required
                className={`${inputCls} font-mono uppercase`}
                placeholder="EX: PROMO10"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
            </Field>
            <Field label="Tipo *">
              <select className={inputCls} value={form.type} onChange={set("type")}>
                <option value="percentage">Percentual (%)</option>
                <option value="fixed">Valor fixo (R$)</option>
              </select>
            </Field>
            <Field label={form.type === "percentage" ? "Desconto (%) *" : "Desconto (R$) *"}>
              <input
                required
                type="number"
                step="any"
                min={0}
                max={form.type === "percentage" ? 100 : undefined}
                className={inputCls}
                placeholder={form.type === "percentage" ? "10" : "15.00"}
                value={form.value}
                onChange={set("value")}
              />
            </Field>
            <Field label="Pedido mínimo (R$)">
              <input
                type="number"
                step="any"
                min={0}
                className={inputCls}
                placeholder="50.00"
                value={form.minOrderValue}
                onChange={set("minOrderValue")}
              />
            </Field>
            <Field label="Máximo de usos (opcional)">
              <input
                type="number"
                step={1}
                min={1}
                className={inputCls}
                placeholder="100"
                value={form.maxUses}
                onChange={set("maxUses")}
              />
            </Field>
            <Field label="Expira em">
              <input
                type="date"
                className={inputCls}
                value={form.expiresAt}
                onChange={set("expiresAt")}
              />
            </Field>
          </div>
          <Field label="Descrição interna">
            <input
              className={inputCls}
              placeholder="Campanha de verão..."
              value={form.description}
              onChange={set("description")}
            />
          </Field>
        </form>
      </AdminModal>

      {/* List */}
      {coupons.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 py-20 text-center">
          <Tag className="mb-3 h-9 w-9 text-white/20" />
          <p className="text-sm font-medium text-white/50">Nenhum cupom criado ainda.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {coupons.map((c) => {
            const expiry = toJsDate(c.expiresAt);
            const expired = Boolean(expiry && expiry < new Date());
            return (
              <div
                key={c.id}
                className={`flex flex-col gap-3 rounded-2xl border p-4 transition-all sm:flex-row sm:items-center ${
                  c.active && !expired
                    ? "border-white/10 bg-white/[0.03]"
                    : "border-white/5 bg-white/[0.015] opacity-65"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/25 bg-blue-500/12">
                    <Tag className="h-4 w-4 text-blue-300" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-white">{c.code}</span>
                      <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-semibold text-blue-200">
                        {c.type === "percentage"
                          ? `${c.value}%`
                          : `R$ ${c.value.toFixed(2).replace(".", ",")}`}
                      </span>
                      {expired && (
                        <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-300">
                          Expirado
                        </span>
                      )}
                      {!c.active && !expired && (
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white/60">
                          Inativo
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-white/55">
                      {c.minOrderValue ? (
                        <span>Mín. R$ {c.minOrderValue.toFixed(2).replace(".", ",")}</span>
                      ) : null}
                      <span>
                        {c.usedCount ?? 0}
                        {c.maxUses ? `/${c.maxUses}` : ""} usos
                      </span>
                      {expiry && <span>Expira {expiry.toLocaleDateString("pt-BR")}</span>}
                      {c.description && <span className="truncate">{c.description}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onToggle(c)}
                    title={c.active ? "Desativar" : "Ativar"}
                    aria-label={c.active ? `Desativar ${c.code}` : `Ativar ${c.code}`}
                    className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/60 transition hover:bg-white/[0.08] hover:text-white"
                  >
                    {c.active ? (
                      <ToggleRight className="h-5 w-5 text-blue-400" />
                    ) : (
                      <ToggleLeft className="h-5 w-5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(c.id)}
                    title="Excluir"
                    aria-label={`Excluir ${c.code}`}
                    className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/55 transition hover:border-red-400/30 hover:bg-red-500/15 hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
