import { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, X } from 'lucide-react';

export const COOKIE_CONSENT_STORAGE_KEY = 'himara_cookie_consent_v1';

export type CookieConsentChoice = 'unset' | 'accepted' | 'rejected';

export function getCookieConsentChoice(): CookieConsentChoice {
  try {
    const val = localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (val === 'accepted' || val === 'rejected') return val;
  } catch {
    // ignore storage errors
  }
  return 'unset';
}

interface CookieConsentBannerProps {
  enabled?: boolean;
  onConsentChange?: (choice: CookieConsentChoice) => void;
  onOpenPrivacyLegal?: () => void;
}

export function CookieConsentBanner({
  enabled = true,
  onConsentChange,
  onOpenPrivacyLegal,
}: CookieConsentBannerProps) {
  const [choice, setChoice] = useState<CookieConsentChoice>(() => getCookieConsentChoice());
  const [prefsOpen, setPrefsOpen] = useState(false);

  useEffect(() => {
    const openListener = () => setPrefsOpen(true);
    window.addEventListener('himara:open-cookie-prefs', openListener);
    return () => window.removeEventListener('himara:open-cookie-prefs', openListener);
  }, []);

  if (!enabled && !prefsOpen) return null;

  const saveChoice = (next: 'accepted' | 'rejected') => {
    try {
      localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, next);
    } catch {
      // ignore storage quota errors
    }
    setChoice(next);
    setPrefsOpen(false);
    onConsentChange?.(next);
  };

  if (choice !== 'unset' && !prefsOpen) return null;

  return (
    <div
      role="dialog"
      aria-label="Gestion des cookies et mesure d'audience"
      className="fixed bottom-16 lg:bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-50 rounded-2xl bg-[#0B1E16] text-[#F4F3EB] border border-[#D4A537]/70 p-4 sm:p-5 shadow-2xl space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[#D4A537]">
          <Cookie className="w-4 h-4 shrink-0" />
          <span>Cookies &amp; Confidentialité · Himara Render</span>
        </div>
        {choice !== 'unset' && (
          <button
            type="button"
            onClick={() => setPrefsOpen(false)}
            aria-label="Fermer les préférences cookies"
            className="text-white/75 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="text-xs text-[#DCE3DC] leading-relaxed">
        Les cookies techniques essentiels assurent votre panier, votre session et la sécurité 2FA.
        Les statistiques anonymes de visite ne sont activées qu&apos;avec votre accord explicite.
      </p>

      <div className="rounded-lg bg-black/30 border border-white/10 p-2.5 text-[11px] flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
          <ShieldCheck className="w-3.5 h-3.5" />
          Cookies strictement nécessaires
        </span>
        <span className="font-mono text-[#D4A537]">Toujours actifs</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => saveChoice('rejected')}
          className="px-3.5 py-2 rounded-full border border-white/25 hover:border-[#D4A537] text-xs font-semibold text-white cursor-pointer"
        >
          Refuser les analytics
        </button>
        <div className="flex items-center gap-2">
          {onOpenPrivacyLegal && (
            <button
              type="button"
              onClick={onOpenPrivacyLegal}
              className="text-[11px] underline text-[#D4A537] cursor-pointer"
            >
              Charte
            </button>
          )}
          <button
            type="button"
            onClick={() => saveChoice('accepted')}
            className="px-4 py-2 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-xs font-bold cursor-pointer"
          >
            Accepter
          </button>
        </div>
      </div>
    </div>
  );
}
