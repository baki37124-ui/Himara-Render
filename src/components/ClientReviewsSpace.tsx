import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Star,
  ThumbsUp,
} from 'lucide-react';
import type { ClientAppreciationRecord, OrderReceipt } from '../types/himara';
import { safeFetchJson } from '../utils/himaraHelpers';

const APPRECIATION_TAGS = [
  'Organisation au top',
  'Billet QR instantané',
  'Application fluide',
  'Support client réactif',
  'Excellent rapport qualité/prix',
  'Expérience recommandée',
];

interface ClientReviewsSpaceProps {
  branch?: string;
  itemId?: string;
  itemTitle?: string;
  heading?: string;
  subtitle?: string;
  defaultAuthorName?: string;
  orders?: OrderReceipt[];
  isAdmin?: boolean;
  adminSessionToken?: string;
  compact?: boolean;
}

export function ClientReviewsSpace({
  branch = '',
  itemId = '',
  itemTitle = '',
  heading = 'Espace avis, commentaires & appréciations clients',
  subtitle = 'Partagez votre retour d’expérience, notez nos services et consultez les appréciations vérifiées de la communauté Himara Render.',
  defaultAuthorName = '',
  orders = [],
  isAdmin = false,
  adminSessionToken = '',
  compact = false,
}: ClientReviewsSpaceProps) {
  const [reviews, setReviews] = useState<ClientAppreciationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [avgRating, setAvgRating] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [authorName, setAuthorName] = useState(defaultAuthorName);
  const [authorCity, setAuthorCity] = useState('');
  const [rating, setRating] = useState(5);
  const [appreciationTag, setAppreciationTag] = useState(APPRECIATION_TAGS[0]);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [helpfulBusyId, setHelpfulBusyId] = useState<string | null>(null);

  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [adminActionBusyId, setAdminActionBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (defaultAuthorName && !authorName) {
      setAuthorName(defaultAuthorName);
    }
  }, [defaultAuthorName]);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (branch) params.set('branch', branch);
    if (itemId) params.set('itemId', itemId);
    const headers: Record<string, string> = {};
    if (isAdmin && adminSessionToken) {
      headers.Authorization = `Bearer ${adminSessionToken}`;
    }
    const res = await safeFetchJson<{
      ok?: boolean;
      items?: ClientAppreciationRecord[];
      averageRating?: number;
      totalCount?: number;
    }>(`/api/client-appreciations?${params.toString()}`, { headers }, 1);
    if (res.ok && res.data) {
      setReviews(Array.isArray(res.data.items) ? res.data.items : []);
      setAvgRating(Number(res.data.averageRating || 0));
      setTotalCount(Number(res.data.totalCount || 0));
    }
    setLoading(false);
  }, [branch, itemId, isAdmin, adminSessionToken]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const confirmedOrder = orders.find(
    (o) =>
      (o.status === 'Payée & Confirmée' || o.status === 'Confirmée (Gratuit)') &&
      (!itemId || o.items.some((it) => it.itemId === itemId || it.itemId.startsWith(`${itemId}::`)))
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedbackMsg(null);
    if (authorName.trim().length < 2 || comment.trim().length < 4) {
      setFeedbackMsg({
        type: 'err',
        text: 'Veuillez saisir votre nom (2 caractères min.) et votre commentaire (4 caractères min.).',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await safeFetchJson<{
        ok?: boolean;
        appreciation?: ClientAppreciationRecord;
        error?: string;
      }>(
        '/api/client-appreciations',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            branch: branch || 'render',
            itemId: itemId || undefined,
            itemTitle: itemTitle || undefined,
            authorName: authorName.trim(),
            authorCity: authorCity.trim() || undefined,
            rating,
            appreciationTag,
            comment: comment.trim(),
            orderId: confirmedOrder?.id,
            orderToken: confirmedOrder?.orderToken,
          }),
        },
        0
      );

      if (!res.ok || !res.data?.appreciation) {
        setFeedbackMsg({
          type: 'err',
          text: res.errorMessage || res.data?.error || 'Impossible de publier cet avis pour le moment.',
        });
        return;
      }

      setComment('');
      setFormOpen(false);
      setFeedbackMsg({
        type: 'ok',
        text: 'Merci ! Votre avis et appréciation client sont publiés.',
      });
      await loadReviews();
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = async (id: string) => {
    setHelpfulBusyId(id);
    try {
      const res = await safeFetchJson<{ ok?: boolean; appreciation?: ClientAppreciationRecord }>(
        `/api/client-appreciations/${encodeURIComponent(id)}/helpful`,
        { method: 'POST' },
        0
      );
      if (res.ok && res.data?.appreciation) {
        const updated = res.data.appreciation;
        setReviews((prev) => prev.map((r) => (r.id === id ? updated : r)));
      }
    } finally {
      setHelpfulBusyId(null);
    }
  };

  const handleAdminReply = async (id: string) => {
    if (!adminSessionToken || replyText.trim().length < 2) return;
    setAdminActionBusyId(id);
    try {
      const res = await safeFetchJson<{ ok?: boolean; appreciation?: ClientAppreciationRecord }>(
        `/api/admin/client-appreciations/${encodeURIComponent(id)}/reply`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSessionToken}`,
          },
          body: JSON.stringify({ reply: replyText.trim() }),
        },
        0
      );
      if (res.ok && res.data?.appreciation) {
        const updated = res.data.appreciation;
        setReviews((prev) => prev.map((r) => (r.id === id ? updated : r)));
        setReplyOpenId(null);
        setReplyText('');
      }
    } finally {
      setAdminActionBusyId(null);
    }
  };

  const handleAdminModerate = async (id: string, action: 'hide' | 'restore') => {
    if (!adminSessionToken) return;
    setAdminActionBusyId(id);
    try {
      const res = await safeFetchJson<{ ok?: boolean; appreciation?: ClientAppreciationRecord }>(
        `/api/admin/client-appreciations/${encodeURIComponent(id)}/moderate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSessionToken}`,
          },
          body: JSON.stringify({ action }),
        },
        0
      );
      if (res.ok && res.data?.appreciation) {
        const updated = res.data.appreciation;
        setReviews((prev) => prev.map((r) => (r.id === id ? updated : r)));
      }
    } finally {
      setAdminActionBusyId(null);
    }
  };

  const visibleReviews = reviews.filter((r) => isAdmin || r.moderatedStatus !== 'Masqué');

  const distribution = [5, 4, 3, 2, 1].map((star) => {
    const count = visibleReviews.filter((r) => r.moderatedStatus !== 'Masqué' && r.rating === star).length;
    const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
    return { star, count, pct };
  });

  return (
    <section
      id="avis-clients"
      aria-labelledby="client-reviews-heading"
      className={`rounded-2xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 ${
        compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'
      } space-y-6`}
    >
      {/* En-tête + bouton CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#17231D]/10 dark:border-white/10">
        <div className="space-y-1 max-w-2xl">
          <h2
            id="client-reviews-heading"
            className="font-display text-xl sm:text-2xl font-bold text-[#17231D] dark:text-white"
          >
            {heading}
          </h2>
          <p className="text-xs sm:text-sm text-[#4F5B53] dark:text-[#C2CCC5]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#113B2B] hover:bg-[#19543D] text-white text-xs sm:text-sm font-semibold transition-colors shrink-0 cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4 text-[#D4A537]" />
          <span>{formOpen ? 'Fermer le formulaire' : 'Laisser une appréciation'}</span>
        </button>
      </div>

      {/* Synthèse honnête des notes */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-4 flex flex-col items-start gap-2">
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-4xl font-bold tabular-nums text-[#17231D] dark:text-white">
              {totalCount > 0 ? avgRating.toFixed(1) : '—'}
            </span>
            <span className="text-sm text-[#5B675F] dark:text-[#A9B5AD]">/ 5</span>
          </div>
          <div className="flex items-center gap-1" aria-label={`Note moyenne ${avgRating} sur 5`}>
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className={`w-4 h-4 ${
                  s <= Math.round(avgRating)
                    ? 'fill-[#D4A537] text-[#D4A537]'
                    : 'text-[#17231D]/20 dark:text-white/20'
                }`}
              />
            ))}
          </div>
          <p className="text-xs text-[#5B675F] dark:text-[#A9B5AD]">
            {totalCount === 0
              ? 'Aucun avis pour l’instant · Soyez le premier client à partager votre avis.'
              : `${totalCount} appréciation${totalCount > 1 ? 's' : ''} publiée${totalCount > 1 ? 's' : ''}`}
          </p>
        </div>

        <div className="md:col-span-8 space-y-2">
          {distribution.map((row) => (
            <div key={row.star} className="flex items-center gap-3 text-xs">
              <span className="w-10 font-mono tabular-nums text-[#4F5B53] dark:text-[#B4BEB7]">
                {row.star} ★
              </span>
              <div className="flex-1 h-2 rounded-full bg-[#17231D]/8 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#D4A537] transition-all duration-300"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
              <span className="w-12 text-right font-mono tabular-nums text-[#5B675F] dark:text-[#A9B5AD]">
                {row.count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {feedbackMsg && (
        <div
          role="status"
          className={`p-3.5 rounded-lg text-xs sm:text-sm font-medium border ${
            feedbackMsg.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-500/30 text-red-800 dark:text-red-200'
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Formulaire d'envoi avis & appréciation */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E17] border border-[#17231D]/12 dark:border-white/12 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-[#17231D] dark:text-white">
              Publier votre commentaire &amp; appréciation
              {itemTitle ? ` · ${itemTitle}` : ''}
            </h3>
            {confirmedOrder && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Achat vérifié détecté ({confirmedOrder.id})</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#17231D] dark:text-[#E7E5DA] mb-1">
                Votre nom ou prénom *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Ex. Sarah Mbemba"
                className="w-full min-h-[42px] px-3 rounded-lg bg-white dark:bg-[#17261F] border border-[#17231D]/20 dark:border-white/20 text-sm text-[#17231D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A537]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17231D] dark:text-[#E7E5DA] mb-1">
                Ville / Pays (optionnel)
              </label>
              <input
                type="text"
                maxLength={80}
                value={authorCity}
                onChange={(e) => setAuthorCity(e.target.value)}
                placeholder="Ex. Kinshasa, Lubumbashi, Paris…"
                className="w-full min-h-[42px] px-3 rounded-lg bg-white dark:bg-[#17261F] border border-[#17231D]/20 dark:border-white/20 text-sm text-[#17231D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A537]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#17231D] dark:text-[#E7E5DA]">
              Votre note *
            </span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#17261F] cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      n <= rating
                        ? 'fill-[#D4A537] text-[#D4A537]'
                        : 'text-[#17231D]/25 dark:text-white/25'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-semibold text-[#4F5B53] dark:text-[#C2CCC5] ml-2">
                {rating} / 5
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#17231D] dark:text-[#E7E5DA]">
              Point fort apprécié
            </span>
            <div className="flex flex-wrap gap-2">
              {APPRECIATION_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setAppreciationTag(tag)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    appreciationTag === tag
                      ? 'bg-[#113B2B] text-white'
                      : 'bg-white dark:bg-[#17261F] text-[#4F5B53] dark:text-[#C2CCC5] border border-[#17231D]/15 dark:border-white/15 hover:border-[#D4A537]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#17231D] dark:text-[#E7E5DA] mb-1">
              Votre avis détaillé *
            </label>
            <textarea
              required
              minLength={4}
              maxLength={800}
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Décrivez votre expérience (réservation, accueil, billetterie QR, application, accompagnement...)"
              className="w-full p-3 rounded-lg bg-white dark:bg-[#17261F] border border-[#17231D]/20 dark:border-white/20 text-sm text-[#17231D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A537]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[42px] px-4 rounded-lg border border-[#17231D]/20 dark:border-white/20 text-xs font-semibold text-[#4F5B53] dark:text-[#C2CCC5] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Publication…' : 'Publier mon commentaire'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Liste des appréciations */}
      {loading ? (
        <p className="text-xs text-[#5B675F] dark:text-[#A9B5AD] py-4">
          Chargement des appréciations clients…
        </p>
      ) : visibleReviews.length === 0 ? (
        <div className="py-6 text-center text-xs sm:text-sm text-[#5B675F] dark:text-[#A9B5AD]">
          Aucun commentaire publié dans cet espace pour le moment. Cliquez sur « Laisser une appréciation » pour inaugurer cet espace.
        </div>
      ) : (
        <div className="divide-y divide-[#17231D]/10 dark:divide-white/10">
          {visibleReviews.map((rev) => (
            <article
              key={rev.id}
              className={`py-5 first:pt-2 last:pb-0 space-y-2.5 ${
                rev.moderatedStatus === 'Masqué' ? 'opacity-55' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#17231D] dark:text-white">
                    <span>{rev.authorName}</span>
                    {rev.authorCity && (
                      <span className="text-xs font-normal text-[#5B675F] dark:text-[#A9B5AD]">
                        · {rev.authorCity}
                      </span>
                    )}
                    {rev.verifiedPurchase && (
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        · Achat vérifié
                      </span>
                    )}
                    {rev.moderatedStatus === 'Masqué' && (
                      <span className="text-xs font-semibold text-red-600">· Masqué (Admin)</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B675F] dark:text-[#A9B5AD]">
                    <span>{rev.appreciationTag}</span>
                    {rev.itemTitle && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{rev.itemTitle}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <time dateTime={rev.createdAt}>
                      {new Date(rev.createdAt).toLocaleDateString('fr-FR')}
                    </time>
                  </div>
                </div>

                <div className="flex items-center gap-1" aria-label={`Note ${rev.rating} sur 5`}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= rev.rating
                          ? 'fill-[#D4A537] text-[#D4A537]'
                          : 'text-[#17231D]/20 dark:text-white/20'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <p className="text-sm text-[#17231D] dark:text-[#E7ECEA] leading-relaxed whitespace-pre-line">
                {rev.comment}
              </p>

              {rev.adminReply && (
                <div className="mt-2 ml-4 p-3.5 rounded-lg bg-[#FAF9F5] dark:bg-[#0F1E17] border border-[#17231D]/10 dark:border-white/10 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{rev.adminReplyAuthor || 'Administrateur Himara Render'}</span>
                    {rev.adminReplyAt && (
                      <span className="font-normal text-[#5B675F] dark:text-[#A9B5AD]">
                        · {new Date(rev.adminReplyAt).toLocaleDateString('fr-FR')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-[#35443B] dark:text-[#D7E0DA]">
                    {rev.adminReply}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={helpfulBusyId === rev.id}
                  onClick={() => void handleHelpful(rev.id)}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-md border border-[#17231D]/12 dark:border-white/15 text-xs font-medium text-[#4F5B53] dark:text-[#C2CCC5] hover:border-[#D4A537] cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>Utile</span>
                  <span className="font-mono tabular-nums">({rev.helpfulCount || 0})</span>
                </button>

                {isAdmin && adminSessionToken && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyOpenId(replyOpenId === rev.id ? null : rev.id);
                        setReplyText(rev.adminReply || '');
                      }}
                      className="min-h-[34px] px-3 rounded-md border border-[#D4A537]/40 text-xs font-semibold text-[#113B2B] dark:text-[#D4A537] cursor-pointer"
                    >
                      Répondre (Admin)
                    </button>
                    <button
                      type="button"
                      disabled={adminActionBusyId === rev.id}
                      onClick={() =>
                        void handleAdminModerate(
                          rev.id,
                          rev.moderatedStatus === 'Masqué' ? 'restore' : 'hide'
                        )
                      }
                      className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-md border border-[#17231D]/15 dark:border-white/15 text-xs font-medium text-[#4F5B53] dark:text-[#C2CCC5] cursor-pointer"
                    >
                      {rev.moderatedStatus === 'Masqué' ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Restaurer</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Masquer</span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>

              {isAdmin && replyOpenId === rev.id && (
                <div className="mt-2 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Réponse officielle de l’Administrateur Himara Render…"
                    className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#FAF9F5] dark:bg-[#0F1E17] border border-[#17231D]/20 dark:border-white/20 text-xs text-[#17231D] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={adminActionBusyId === rev.id}
                    onClick={() => void handleAdminReply(rev.id)}
                    className="min-h-[40px] px-4 rounded-lg bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Envoyer réponse
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
