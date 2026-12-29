import { useState } from "react";
import { motion } from "framer-motion";
import { Star, MessageSquare, Trash2, LogIn, Send, ThumbsUp, ThumbsDown, Flag } from "lucide-react";
import { Stars } from "../ui/Stars";
import { useReviews } from "../../hooks/useReviews";
import { useAuth } from "../../contexts/AuthContext";
import { cn } from "../../lib/utils";
import { toast } from "sonner";

function relativeDate(seconds: number): string {
  if (!seconds) return "";
  return new Date(seconds * 1000).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ProductReviews({ productId }: { productId: string }) {
  const { user, loginWithGoogle } = useAuth();
  const {
    reviews,
    loading,
    average,
    count,
    myReview,
    voteStats,
    submit,
    removeMine,
    vote,
    report,
  } = useReviews(productId);

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [reported, setReported] = useState<Set<string>>(new Set());

  const handleVote = async (reviewId: string, value: 1 | -1) => {
    if (!user) {
      loginWithGoogle().catch(() => {});
      return;
    }
    try {
      await vote(reviewId, value);
    } catch {
      toast.error("Não foi possível votar.");
    }
  };

  const handleReport = async (reviewId: string) => {
    if (!user) {
      loginWithGoogle().catch(() => {});
      return;
    }
    try {
      await report(reviewId);
      setReported((p) => new Set(p).add(reviewId));
      toast.success("Denúncia enviada. Nossa equipe vai revisar. Obrigado!");
    } catch {
      toast.error("Não foi possível enviar a denúncia.");
    }
  };

  const startForm = () => {
    setRating(myReview?.rating ?? 0);
    setComment(myReview?.comment ?? "");
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (rating < 1) {
      toast.error("Escolha de 1 a 5 estrelas.");
      return;
    }
    setSending(true);
    try {
      await submit(rating, comment);
      toast.success("Avaliação publicada. Obrigado!");
      setFormOpen(false);
    } catch {
      toast.error("Não foi possível enviar sua avaliação.");
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async () => {
    try {
      await removeMine();
      setFormOpen(false);
      setRating(0);
      setComment("");
      toast.success("Avaliação removida.");
    } catch {
      toast.error("Não foi possível remover.");
    }
  };

  return (
    <section id="avaliacoes" className="mt-16 scroll-mt-24 sm:mt-20">
      <div className="mb-6 flex items-center gap-2.5">
        <MessageSquare className="h-5 w-5 text-primary" />
        <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">Avaliações</h2>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[280px_1fr] lg:gap-8">
        {/* Resumo / média */}
        <div className="rounded-2xl border border-border bg-surface-card p-6 text-center lg:sticky lg:top-24">
          {count > 0 ? (
            <>
              <p className="font-mono text-5xl font-bold leading-none text-foreground">
                {average.toFixed(1)}
              </p>
              <Stars value={average} size="w-5 h-5" className="mt-2 justify-center" />
              <p className="mt-2 text-xs text-dim">
                {count} avaliação{count > 1 ? "ões" : ""}
              </p>
            </>
          ) : (
            <>
              <Star className="mx-auto h-8 w-8 text-dim" />
              <p className="mt-3 text-sm font-semibold text-foreground">Ainda sem avaliações</p>
              <p className="mt-1 text-xs text-secondary">Seja o primeiro a avaliar esta peça.</p>
            </>
          )}

          {!formOpen &&
            (user ? (
              <button
                type="button"
                onClick={startForm}
                className="mt-5 min-h-11 w-full rounded-xl bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-primary-dark"
              >
                {myReview ? "Editar minha avaliação" : "Avaliar produto"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => loginWithGoogle().catch(() => {})}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-card px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated"
              >
                <LogIn className="h-4 w-4" /> Entrar para avaliar
              </button>
            ))}
        </div>

        {/* Form + lista */}
        <div className="space-y-4">
          {formOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4 rounded-2xl border border-primary/25 bg-surface-card p-5"
            >
              <div>
                <p className="mb-2 text-xs font-semibold text-secondary">Sua nota</p>
                <Stars value={rating} onChange={setRating} size="w-7 h-7" />
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Conte como foi sua experiência com o produto (opcional)…"
                className="w-full resize-none rounded-xl border border-border-strong bg-surface p-3 text-sm text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={sending}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50"
                >
                  <Send className="h-4 w-4" /> {sending ? "Enviando…" : "Publicar avaliação"}
                </button>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-11 rounded-xl border border-border-strong bg-surface-card px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated"
                >
                  Cancelar
                </button>
                {myReview && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-500/20 px-4 text-xs font-semibold text-red-700 transition-colors hover:bg-red-500/10 dark:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" /> Excluir
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {loading ? (
            <div className="py-10 text-center text-xs text-dim">Carregando avaliações…</div>
          ) : reviews.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface-card p-8 text-center text-sm text-secondary">
              Nenhuma avaliação publicada ainda.
            </div>
          ) : (
            reviews.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-border bg-surface-card p-4 sm:p-5"
              >
                <div className="flex items-center gap-3">
                  {r.userPhoto ? (
                    <img
                      src={r.userPhoto}
                      alt=""
                      className="h-10 w-10 rounded-full border border-border object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-xs font-bold text-primary">
                      {(r.userName || "C")[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {r.userName || "Cliente"}
                    </p>
                    <div className="flex items-center gap-2">
                      <Stars value={r.rating} size="w-3.5 h-3.5" />
                      <span className="text-xs text-dim">
                        {relativeDate(
                          r.createdAt && "seconds" in r.createdAt ? r.createdAt.seconds : 0,
                        )}
                      </span>
                    </div>
                  </div>
                </div>
                {r.comment && (
                  <p className="mt-3 text-sm leading-relaxed text-secondary">{r.comment}</p>
                )}

                {(() => {
                  const st = voteStats.get(r.id) ?? { up: 0, down: 0, mine: 0 as 0 | 1 | -1 };
                  const isOwn = r.userId === user?.uid;
                  return (
                    <div className="mt-3 flex flex-wrap items-center gap-2.5 border-t border-border pt-3">
                      <span className="text-xs font-medium text-dim">Isto foi útil?</span>
                      <button
                        type="button"
                        onClick={() => !isOwn && handleVote(r.id, 1)}
                        disabled={isOwn}
                        className={cn(
                          "inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors",
                          st.mine === 1
                            ? "border-buy/40 bg-buy/10 text-buy"
                            : "border-border text-secondary hover:bg-surface-elevated hover:text-foreground",
                          isOwn && "cursor-default opacity-45",
                        )}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" /> {st.up > 0 ? st.up : "Sim"}
                      </button>
                      <button
                        type="button"
                        onClick={() => !isOwn && handleVote(r.id, -1)}
                        disabled={isOwn}
                        className={cn(
                          "inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors",
                          st.mine === -1
                            ? "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
                            : "border-border text-secondary hover:bg-surface-elevated hover:text-foreground",
                          isOwn && "cursor-default opacity-45",
                        )}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" /> {st.down > 0 ? st.down : "Não"}
                      </button>
                      {!isOwn &&
                        (reported.has(r.id) ? (
                          <span className="ml-auto text-xs font-medium text-dim">Denunciado</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReport(r.id)}
                            className="ml-auto inline-flex min-h-11 items-center gap-1 px-2 text-xs font-medium text-dim transition-colors hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Flag className="h-3.5 w-3.5" /> Denunciar
                          </button>
                        ))}
                    </div>
                  );
                })()}
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

export default ProductReviews;
