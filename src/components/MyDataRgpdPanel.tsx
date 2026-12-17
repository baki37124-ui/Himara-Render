import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Download,
  Laptop,
  LogOut,
  Shield,
  Trash2,
} from 'lucide-react';
import type { MemberAccountSummary } from '../types/himara';
import { safeFetchJson } from '../utils/himaraHelpers';
import { resolveApiUrl } from '../utils/apiClient';
import { SkeletonLoader } from './SkeletonLoader';

interface UserSessionRecord {
  id: string;
  userAgent: string;
  ip: string;
  createdAt: string;
  lastSeenAt: string;
}

interface MyDataRgpdPanelProps {
  memberSessionToken: string;
  memberAccount: MemberAccountSummary;
  onAccountUpdated?: (account: MemberAccountSummary) => void;
}

export function MyDataRgpdPanel({
  memberSessionToken,
  memberAccount,
  onAccountUpdated,
}: MyDataRgpdPanelProps) {
  const [sessions, setSessions] = useState<UserSessionRecord[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  const [emailSales, setEmailSales] = useState(memberAccount.notificationPrefs?.emailSales !== false);
  const [emailPayouts, setEmailPayouts] = useState(memberAccount.notificationPrefs?.emailPayouts !== false);
  const [emailSecurity, setEmailSecurity] = useState(memberAccount.notificationPrefs?.emailSecurity !== false);
  const [emailMarketing, setEmailMarketing] = useState(memberAccount.notificationPrefs?.emailMarketing === true);

  const headers = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (memberSessionToken && memberSessionToken !== 'cookie-session') {
      h['x-himara-member-token'] = memberSessionToken;
    }
    return h;
  }, [memberSessionToken]);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const res = await safeFetchJson<{ sessions?: UserSessionRecord[] }>(
        '/api/accounts/sessions',
        { headers },
        1
      );
      if (res.ok && Array.isArray(res.data?.sessions)) {
        setSessions(res.data.sessions);
      }
    } finally {
      setSessionsLoading(false);
    }
  }, [headers]);

  useEffect(() => {
    if (memberSessionToken) {
      void loadSessions();
    }
  }, [memberSessionToken, loadSessions]);

  const handleExportJson = async () => {
    setBusy(true);
    setFeedback('');
    try {
      const resp = await fetch(resolveApiUrl('/api/accounts/me/export'), {
        headers,
        credentials: 'include',
      });
      if (!resp.ok) {
        setFeedback('Exportation impossible pour le moment.');
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `himara-mes-donnees-${memberAccount.id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback('Exportation JSON complète téléchargée.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePrefs = async () => {
    setBusy(true);
    setFeedback('');
    try {
      const res = await safeFetchJson<{ ok?: boolean; account?: MemberAccountSummary }>(
        '/api/accounts/notification-prefs',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ emailSales, emailPayouts, emailSecurity, emailMarketing }),
        },
        0
      );
      if (res.ok && res.data?.account) {
        onAccountUpdated?.(res.data.account);
        setFeedback('Préférences de notifications enregistrées.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRequest = async () => {
    setBusy(true);
    setFeedback('');
    try {
      const res = await safeFetchJson<{
        ok?: boolean;
        delayHours?: number;
        account?: MemberAccountSummary;
        error?: string;
      }>(
        '/api/accounts/me/delete-request',
        { method: 'POST', headers },
        0
      );
      if (res.ok && res.data?.account) {
        onAccountUpdated?.(res.data.account);
        setFeedback(
          `Suppression programmée avec délai de grâce de ${res.data.delayHours ?? 48}h. Vous pouvez annuler à tout moment avant l’échéance.`
        );
      } else {
        setFeedback(res.errorMessage || res.data?.error || 'Impossible de programmer la suppression.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCancel = async () => {
    setBusy(true);
    setFeedback('');
    try {
      const res = await safeFetchJson<{ ok?: boolean; account?: MemberAccountSummary }>(
        '/api/accounts/me/delete-cancel',
        { method: 'POST', headers },
        0
      );
      if (res.ok && res.data?.account) {
        onAccountUpdated?.(res.data.account);
        setFeedback('Demande de suppression annulée. Votre compte reste actif.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 sm:p-6 space-y-6">
      <div className="space-y-1">
        <h2 className="font-display text-xl font-bold flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#D4A537]" />
          <span>Mes données (RGPD &amp; Confidentialité)</span>
        </h2>
        <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
          Consultez vos données enregistrées, exportez votre dossier JSON, révoquez vos sessions ou gérez vos notifications.
        </p>
      </div>

      {/* Exportation JSON */}
      <div className="rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="space-y-0.5">
          <div className="font-bold">Portabilité des données (JSON complet)</div>
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">
            Inclut : profil, articles, vitrines, commandes, écritures partenaires, comptes masqués et sessions.
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleExportJson()}
          className="min-h-[42px] px-4 rounded-full bg-[#113B2B] text-[#D4A537] font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Télécharger mes données (.json)</span>
        </button>
      </div>

      {/* Préférences e-mails */}
      <div className="space-y-3 text-xs">
        <div className="font-bold flex items-center gap-1.5">
          <Bell className="w-4 h-4 text-[#D4A537]" />
          <span>Préférences de notifications</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#17231D]/15 dark:border-white/15 cursor-pointer">
            <input
              type="checkbox"
              checked={emailSales}
              onChange={(e) => setEmailSales(e.target.checked)}
            />
            <span>Ventes &amp; confirmations de commande</span>
          </label>
          <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#17231D]/15 dark:border-white/15 cursor-pointer">
            <input
              type="checkbox"
              checked={emailPayouts}
              onChange={(e) => setEmailPayouts(e.target.checked)}
            />
            <span>Versements &amp; retraits partenaires</span>
          </label>
          <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#17231D]/15 dark:border-white/15 cursor-pointer">
            <input
              type="checkbox"
              checked={emailSecurity}
              onChange={(e) => setEmailSecurity(e.target.checked)}
            />
            <span>Alertes de sécurité &amp; compte de réception</span>
          </label>
          <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#17231D]/15 dark:border-white/15 cursor-pointer">
            <input
              type="checkbox"
              checked={emailMarketing}
              onChange={(e) => setEmailMarketing(e.target.checked)}
            />
            <span>Nouveautés Himara Render</span>
          </label>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSavePrefs()}
          className="min-h-[40px] px-4 rounded-full border border-[#D4A537] text-xs font-bold cursor-pointer"
        >
          Enregistrer mes préférences
        </button>
      </div>

      {/* Sessions actives */}
      <div className="space-y-3 text-xs">
        <div className="font-bold flex items-center gap-1.5">
          <Laptop className="w-4 h-4 text-[#D4A537]" />
          <span>Appareils &amp; sessions actives ({sessions.length})</span>
        </div>
        {sessionsLoading ? (
          <SkeletonLoader variant="row" count={2} />
        ) : sessions.length === 0 ? (
          <p className="text-[#5B675F] dark:text-[#B4BEB7]">
            Aucune autre session active enregistrée.
          </p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#17231D]/10 dark:border-white/10"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{s.userAgent || 'Navigateur / Mobile'}</div>
                  <div className="font-mono text-[11px] opacity-75">
                    IP : {s.ip} · Vu le {new Date(s.lastSeenAt).toLocaleString('fr-FR')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await safeFetchJson(
                      `/api/accounts/sessions/${encodeURIComponent(s.id)}`,
                      { method: 'DELETE', headers },
                      0
                    );
                    await loadSessions();
                  }}
                  className="min-h-[38px] px-3 rounded-full border border-red-400/50 text-red-600 dark:text-red-300 font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Révoquer</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Suppression de compte avec délai */}
      <div className="rounded-xl border border-red-400/40 bg-red-950/10 p-4 space-y-2 text-xs">
        <div className="font-bold text-red-700 dark:text-red-300 flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4" />
          <span>Suppression du compte</span>
        </div>
        {memberAccount.deletionScheduledAt ? (
          <div className="space-y-2">
            <p>
              Suppression programmée pour le{' '}
              <strong>{new Date(memberAccount.deletionScheduledAt).toLocaleString('fr-FR')}</strong>.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDeleteCancel()}
              className="min-h-[40px] px-4 rounded-full bg-[#113B2B] text-[#D4A537] font-bold cursor-pointer"
            >
              Annuler la suppression
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#5B675F] dark:text-[#B4BEB7]">
              Demandez la suppression de votre compte avec un délai de rétractation avant exécution définitive.
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDeleteRequest()}
              className="min-h-[40px] px-4 rounded-full border border-red-500/60 text-red-700 dark:text-red-300 font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Demander la suppression</span>
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div className="rounded-lg bg-[#113B2B] text-[#D4A537] px-4 py-2.5 text-xs font-semibold">
          {feedback}
        </div>
      )}
    </div>
  );
}
