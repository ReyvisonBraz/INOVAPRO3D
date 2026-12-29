import { useState, type FormEvent } from "react";
import { ChevronRight, Smartphone, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../../contexts/AuthContext";
import { Button } from "../ui/Button";
import { ResponsiveSheet } from "../ui/ResponsiveSheet";

interface Props {
  onDismiss: () => void;
}

function splitDisplayName(name: string | null): { first: string; last: string } {
  if (!name) return { first: "", last: "" };
  const parts = name.trim().split(/\s+/);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

export default function CompleteProfileModal({ onDismiss }: Props) {
  const { profile, updateProfile } = useAuth();
  const initial = splitDisplayName(profile?.name ?? null);

  const [firstName, setFirstName] = useState(profile?.firstName ?? initial.first);
  const [lastName, setLastName] = useState(profile?.lastName ?? initial.last);
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [saving, setSaving] = useState(false);

  const formatPhone = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const phoneClean = phone.replace(/\D/g, "");
    if (phoneClean.length < 10) {
      toast.error("Informe um celular válido com DDD.");
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: `${firstName.trim()} ${lastName.trim()}`.trim(),
        phone: phoneClean,
      });
      toast.success("Perfil salvo! Bem-vindo(a) à INOVAPRO3D.");
      onDismiss();
    } catch {
      toast.error("Erro ao salvar. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveSheet
      open
      onClose={onDismiss}
      eyebrow="Bem-vindo(a)"
      title="Complete seu perfil"
      subtitle="Para receber avisos do seu pedido via WhatsApp."
      zIndexClass="z-[150]"
      closeLabel="Fechar cadastro de perfil"
      icon={
        profile?.photoURL ? (
          <img
            src={profile.photoURL}
            alt=""
            className="h-11 w-11 rounded-xl border border-primary/30 object-cover"
          />
        ) : (
          <User className="h-5 w-5" />
        )
      }
      footer={
        <div className="space-y-2">
          <Button
            type="submit"
            form="complete-profile-form"
            disabled={saving}
            className="min-h-12 w-full gap-2 rounded-xl text-sm font-semibold"
          >
            {saving ? "Salvando..." : "Salvar e continuar"}
            {!saving && <ChevronRight className="h-4 w-4" />}
          </Button>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-11 w-full rounded-xl text-center text-xs font-medium text-dim transition-colors hover:bg-surface-elevated hover:text-foreground"
          >
            Completar mais tarde
          </button>
        </div>
      }
    >
      <p className="mb-5 text-sm leading-relaxed text-secondary">
        Preencha seu nome e celular com DDD para agilizar entregas e confirmações dos seus pedidos.
      </p>

      <form id="complete-profile-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-first-name"
              className="block text-xs font-semibold text-secondary"
            >
              Nome
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dim" />
              <input
                id="profile-first-name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="João"
                className="min-h-12 w-full rounded-xl border border-border-strong bg-surface pl-10 pr-4 text-sm font-medium text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-last-name"
              className="block text-xs font-semibold text-secondary"
            >
              Sobrenome
            </label>
            <input
              id="profile-last-name"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Silva"
              className="min-h-12 w-full rounded-xl border border-border-strong bg-surface px-4 text-sm font-medium text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-phone" className="block text-xs font-semibold text-secondary">
            WhatsApp (com DDD)
          </label>
          <div className="relative">
            <Smartphone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dim" />
            <input
              id="profile-phone"
              required
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
              placeholder="(91) 99999-9999"
              className="min-h-12 w-full rounded-xl border border-border-strong bg-surface pl-10 pr-4 font-mono text-sm font-medium text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary"
            />
          </div>
          <p className="pl-1 text-xs text-dim">
            Usado apenas para atualizações dos seus pedidos — nunca para spam.
          </p>
        </div>
      </form>
    </ResponsiveSheet>
  );
}
