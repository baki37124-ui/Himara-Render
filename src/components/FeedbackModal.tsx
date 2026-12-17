import { useState, type FormEvent } from 'react';
import { MessageSquarePlus, Star, X } from 'lucide-react';
import { safeFetchJson } from '../utils/himaraHelpers';

interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
  currentRoutePath?: string;
}

export function FeedbackModal({ open, onClose, currentRoutePath = '/' }: FeedbackModalProps) {
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState('Expérience');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const res = await safeFetchJson<{ ok?: boolean; error?: string }>(
        '/api/feedback',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rating,
            category,
            message: message.trim(),
            routePath: currentRoutePath,
          }),
        },
        0
      );
      if (res.ok) {
        setStatusMsg('Merci pour votre avis ! Il a bien été transmis à l’équipe Himara Render.');
        setMessage('');
      } else {
        setStatusMsg(res.errorMessage || res.data?.error || 'Envoi impossible pour le moment.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Donner votre avis"
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0A0D1B] text-white border border-[#D4A537]/60 p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-xl font-bold flex items-center gap-2">
            <MessageSquarePlus className="w-5 h-5 text-[#D4A537]" />
            <span>Donner votre avis</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-xs">
          <div>
            <span className="block font-bold mb-1.5">Note globale</span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`${n} étoile(s)`}
                  className="p-1.5 rounded-lg cursor-pointer"
                >
                  <Star
                    className={`w-6 h-6 ${
                      n <= rating ? 'text-[#D4A537] fill-[#D4A537]' : 'text-white/30'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">Catégorie</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#12172B] border border-white/15 text-white"
            >
              <option value="Expérience">Expérience générale</option>
              <option value="Créateur de sites">Créateur de sites</option>
              <option value="Paiements & Retraits">Paiements &amp; Retraits</option>
              <option value="Suggestion">Suggestion / Amélioration</option>
              <option value="Bug signalé">Signaler un problème</option>
            </select>
          </div>

          <div>
            <label className="block font-bold mb-1">Votre message *</label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Partagez votre ressenti ou une idée d'amélioration..."
              className="w-full p-3 rounded-lg bg-[#12172B] border border-white/15 text-white placeholder:text-[#8E9AC0]"
            />
          </div>

          {statusMsg && (
            <div className="rounded-lg bg-[#113B2B] text-[#D4A537] p-3 font-semibold">
              {statusMsg}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#D4A537] text-[#070914] font-bold cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Envoi...' : 'Envoyer mon avis'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-white/20 font-semibold cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
