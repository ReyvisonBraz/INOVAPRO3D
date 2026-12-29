import type { Dispatch, FormEventHandler, SetStateAction } from "react";
import { Button } from "../../../components/ui/Button";
import type { CustomerDraft } from "../../../services/customers";
import { AdminModal } from "./AdminModal";

interface AdminCustomerFormModalProps {
  isEditing: boolean;
  isSubmitting: boolean;
  customer: CustomerDraft;
  setCustomer: Dispatch<SetStateAction<CustomerDraft>>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
}

export function AdminCustomerFormModal({
  isEditing,
  isSubmitting,
  customer,
  setCustomer,
  onSubmit,
  onClose,
}: AdminCustomerFormModalProps) {
  return (
    <AdminModal
      onClose={onClose}
      size="lg"
      zIndexClass="z-[140]"
      eyebrow={isEditing ? "Refinar cadastro" : "Cadastro manual (CRM)"}
      title={isEditing ? "Editar cliente" : "Novo cliente"}
      closeLabel="Fechar editor de cliente"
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
            form="customer-form"
            disabled={isSubmitting}
            className="min-h-11 rounded-xl px-6 text-xs font-semibold"
          >
            {isSubmitting ? "Salvando..." : isEditing ? "Salvar alterações" : "Cadastrar cliente"}
          </Button>
        </div>
      }
    >
      <form id="customer-form" onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Nome completo</label>
            <input
              required
              value={customer.name}
              onChange={(event) => setCustomer({ ...customer, name: event.target.value })}
              className="admin-input min-h-11 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">Telefone / WhatsApp</label>
            <input
              value={customer.phone}
              onChange={(event) => setCustomer({ ...customer, phone: event.target.value })}
              placeholder="(00) 00000-0000"
              className="admin-input min-h-11 w-full"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">Email de contato</label>
          <input
            type="email"
            value={customer.email}
            onChange={(event) => setCustomer({ ...customer, email: event.target.value })}
            className="admin-input min-h-11 w-full"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">Tel. alternativo</label>
            <input
              value={customer.secondaryPhone}
              onChange={(event) => setCustomer({ ...customer, secondaryPhone: event.target.value })}
              placeholder="(00) 00000-0000"
              className="admin-input min-h-11 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">Contato preferido</label>
            <select
              value={customer.preferredContact}
              onChange={(event) =>
                setCustomer({
                  ...customer,
                  preferredContact: event.target.value as "WHATSAPP" | "PHONE" | "EMAIL",
                })
              }
              className="admin-input min-h-11 w-full"
            >
              <option value="WHATSAPP">WhatsApp</option>
              <option value="PHONE">Telefone</option>
              <option value="EMAIL">Email</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">Aniversário</label>
            <input
              type="date"
              value={customer.birthday}
              onChange={(event) => setCustomer({ ...customer, birthday: event.target.value })}
              className="admin-input min-h-11 w-full"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">Tipo de pessoa</label>
            <select
              value={customer.customerType}
              onChange={(event) =>
                setCustomer({
                  ...customer,
                  customerType: event.target.value as "PERSON" | "COMPANY",
                })
              }
              className="admin-input min-h-11 w-full"
            >
              <option value="PERSON">Pessoa física</option>
              <option value="COMPANY">Empresa</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">CPF / CNPJ</label>
            <input
              value={customer.document}
              onChange={(event) => setCustomer({ ...customer, document: event.target.value })}
              placeholder="Documento"
              className="admin-input min-h-11 w-full"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">CEP</label>
            <input
              value={customer.zipCode}
              onChange={(event) => setCustomer({ ...customer, zipCode: event.target.value })}
              placeholder="00000-000"
              className="admin-input min-h-11 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">Cidade</label>
            <input
              value={customer.city}
              onChange={(event) => setCustomer({ ...customer, city: event.target.value })}
              placeholder="Cidade"
              className="admin-input min-h-11 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">UF</label>
            <input
              value={customer.state}
              onChange={(event) =>
                setCustomer({
                  ...customer,
                  state: event.target.value.toUpperCase().slice(0, 2),
                })
              }
              placeholder="PA"
              className="admin-input min-h-11 w-full"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/75">Endereço completo</label>
          <input
            value={customer.address}
            onChange={(event) => setCustomer({ ...customer, address: event.target.value })}
            placeholder="Rua, número, bairro, complemento"
            className="admin-input min-h-11 w-full"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">Origem</label>
            <input
              value={customer.source}
              onChange={(event) => setCustomer({ ...customer, source: event.target.value })}
              placeholder="Instagram, indicação..."
              className="admin-input min-h-11 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/75">WhatsApp</label>
            <input
              value={customer.whatsapp}
              onChange={(event) => setCustomer({ ...customer, whatsapp: event.target.value })}
              placeholder="(00) 00000-0000"
              className="admin-input min-h-11 w-full"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/80">
            Tags (separadas por vírgula)
          </label>
          <input
            value={customer.tags.join(", ")}
            onChange={(event) =>
              setCustomer({
                ...customer,
                tags: event.target.value
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter((tag) => tag !== ""),
              })
            }
            placeholder="Ex: VIP, B2B, Atacado"
            className="admin-input min-h-11 w-full"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-white/75">Observações gerais</label>
          <textarea
            rows={2}
            value={customer.notes}
            onChange={(event) => setCustomer({ ...customer, notes: event.target.value })}
            placeholder="Anotações visíveis no atendimento"
            className="admin-input w-full"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-amber-200/90">
            Observações internas
          </label>
          <textarea
            rows={2}
            value={customer.internalNotes}
            onChange={(event) => setCustomer({ ...customer, internalNotes: event.target.value })}
            placeholder="Não exibidas ao cliente"
            className="admin-input w-full border-amber-500/25 bg-amber-500/[0.06]"
          />
        </div>
      </form>
    </AdminModal>
  );
}
