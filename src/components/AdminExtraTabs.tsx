import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  MessageSquareWarning,
  QrCode,
  RefreshCw,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import type { OrderReceipt, StoreItem } from '../types/himara';
import { resolveApiUrl } from '../utils/apiClient';
import { safeFetchJson } from '../utils/himaraHelpers';

interface AdminExtraPanelProps {
  tab: 'media-audit' | 'moderation-reviews' | 'analytics-stats';
  adminSessionToken: string;
  items: StoreItem[];
  onRefreshCatalog: () => Promise<void>;
  onJumpToItemEdit: (itemId: string) => void;
  notify: (msg: string) => void;
}

export function AdminExtraTabs({
  tab,
  adminSessionToken,
  items,
  onRefreshCatalog,
  onJumpToItemEdit,
  notify,
}: AdminExtraPanelProps) {
  const [busy, setBusy] = useState(false);

  // Media audit state
  const [mediaAudit, setMediaAudit] = useState<{
    totalItems?: number;
    missingCoverIds?: string[];
    stockPhotoIds?: string[];
    duplicateImageUrls?: { url: string; count: number; itemIds: string[] }[];
  } | null>(null);

  // Moderation, reports & contacts
  const [reports, setReports] = useState<
    {
      id: string;
      targetType: string;
      targetId: string;
      reason: string;
      details?: string;
      reporterEmail?: string;
      status: string;
      createdAt: string;
    }[]
  >([]);
  const [contacts, setContacts] = useState<
    {
      id: string;
      name: string;
      email: string;
      subject: string;
      message: string;
      createdAt: string;
    }[]
  >([]);

  // Stats
  const [stats, setStats] = useState<{
    totalPublishedItems?: number;
    totalOrders?: number;
    paidOrdersCount?: number;
    totalRevenueUsd?: number;
    funnel?: Record<string, number>;
    sellersCount?: number;
    openReportsCount?: number;
  } | null>(null);

  const authHeaders = () => ({
    Authorization: `Bearer ${adminSessionToken}`,
  });

  const loadData = async () => {
    if (!adminSessionToken) return;
    setBusy(true);
    try {
      if (tab === 'media-audit') {
        const res = await safeFetchJson<NonNullable<typeof mediaAudit>>(
          '/api/admin/media-audit',
          { headers: authHeaders() },
          0
        );
        if (res.ok && res.data) setMediaAudit(res.data);
      } else if (tab === 'moderation-reviews') {
        const [repRes, conRes] = await Promise.all([
          safeFetchJson<{ reports?: typeof reports }>(
            '/api/admin/reports',
            { headers: authHeaders() },
            0
          ),
          safeFetchJson<{ messages?: typeof contacts }>(
            '/api/admin/contacts',
            { headers: authHeaders() },
            0
          ),
        ]);
        if (repRes.ok && Array.isArray(repRes.data?.reports)) setReports(repRes.data.reports);
        if (conRes.ok && Array.isArray(conRes.data?.messages)) setContacts(conRes.data.messages);
      } else if (tab === 'analytics-stats') {
        const res = await safeFetchJson<NonNullable<typeof stats>>(
          '/api/admin/stats',
          { headers: authHeaders() },
          0
        );
        if (res.ok && res.data) setStats(res.data);
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [tab, adminSessionToken]);

  const handleDownloadCsv = async (type: 'orders' | 'sellers' | 'stats') => {
    try {
      const resp = await fetch(resolveApiUrl(`/api/admin/export/${type}`), {
        headers: authHeaders(),
        credentials: 'include',
      });
      if (!resp.ok) {
        notify(`Export CSV ${type} refusé (HTTP ${resp.status}).`);
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `himara-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      notify(`Export CSV ${type} téléchargé.`);
    } catch {
      notify('Erreur lors du téléchargement CSV.');
    }
  };

  if (tab === 'media-audit') {
    const missingIds = mediaAudit?.missingCoverIds || [];
    const stockIds = mediaAudit?.stockPhotoIds || [];
    const dupes = mediaAudit?.duplicateImageUrls || [];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#D4A537]" />
              <span>Audit Médias &amp; Qualité visuelle</span>
            </h2>
            <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
              Détection des visuels manquants, doublons entre fiches et photos génériques à remplacer.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D4A537]/60 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            Analyser
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
            <div className="text-[#5B675F] dark:text-[#B4BEB7]">Sans couverture personnalisée</div>
            <div className="text-2xl font-display font-bold mt-1">{missingIds.length}</div>
          </div>
          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
            <div className="text-[#5B675F] dark:text-[#B4BEB7]">URL d&apos;images dupliquées</div>
            <div className="text-2xl font-display font-bold mt-1">{dupes.length}</div>
          </div>
          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
            <div className="text-[#5B675F] dark:text-[#B4BEB7]">Visuels stock génériques</div>
            <div className="text-2xl font-display font-bold mt-1">{stockIds.length}</div>
          </div>
        </div>

        {dupes.length > 0 && (
          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-2.5 text-xs">
            <div className="font-bold text-sm">Images réutilisées sur plusieurs fiches</div>
            {dupes.map((d) => (
              <div
                key={d.url}
                className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-mono truncate max-w-md">{d.url}</span>
                <span className="font-semibold text-[#113B2B] dark:text-[#D4A537]">
                  {d.count}x ({d.itemIds.join(', ')})
                </span>
              </div>
            ))}
          </div>
        )}

        {(missingIds.length > 0 || stockIds.length > 0) && (
          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-2.5 text-xs">
            <div className="font-bold text-sm">Articles à enrichir visuellement</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Array.from(new Set([...missingIds, ...stockIds])).map((id) => {
                const it = items.find((x) => x.id === id);
                return (
                  <div
                    key={id}
                    className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">{it?.title || id}</div>
                      <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                        {missingIds.includes(id) ? 'Sans image (monogramme affiché)' : 'Image stock à personnaliser'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJumpToItemEdit(id)}
                      className="px-3 py-1 rounded-full bg-[#113B2B] text-white font-semibold shrink-0 cursor-pointer"
                    >
                      Modifier
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (tab === 'moderation-reviews') {
    const allReviews = items.flatMap((it) =>
      (it.reviews || []).map((rev) => ({ item: it, rev }))
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <MessageSquareWarning className="w-5 h-5 text-[#D4A537]" />
              <span>Avis clients, Signalements &amp; Messages Contact</span>
            </h2>
            <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
              Modération des avis vérifiés, traitement des signalements visiteurs et boîte de réception Contact.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D4A537]/60 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>

        {/* Visitor Reports */}
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-[#D4A537]" />
            <span>Signalements reçus ({reports.length})</span>
          </h3>
          {reports.length === 0 ? (
            <p className="text-[#5B675F] dark:text-[#B4BEB7]">Aucun signalement en attente.</p>
          ) : (
            <div className="space-y-2.5">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3.5 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold">
                      [{rep.targetType}] {rep.targetId} — {rep.reason}
                    </div>
                    <div className="text-[#4F5B53] dark:text-[#B4BEB7]">
                      {rep.details || 'Aucun détail supplémentaire'} · {rep.reporterEmail || 'Visiteur'} · Statut :{' '}
                      <strong>{rep.status}</strong>
                    </div>
                  </div>
                  {rep.status !== 'Traité' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await safeFetchJson(
                          `/api/admin/reports/${encodeURIComponent(rep.id)}/resolve`,
                          {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', ...authHeaders() },
                            body: JSON.stringify({ status: 'Traité' }),
                          },
                          0
                        );
                        if (r.ok) {
                          notify('Signalement marqué comme traité.');
                          void loadData();
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#113B2B] text-white font-semibold cursor-pointer"
                    >
                      Marquer traité
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reviews Moderation */}
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold">Avis publiés ({allReviews.length})</h3>
          {allReviews.length === 0 ? (
            <p className="text-[#5B675F] dark:text-[#B4BEB7]">Aucun avis enregistré.</p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {allReviews.map(({ item, rev }) => {
                const isHidden = rev.moderatedStatus === 'Masqué';
                return (
                  <div
                    key={rev.id}
                    className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 max-w-xl">
                      <div className="font-bold">
                        {item.title} · {rev.author} ({rev.rating}/5)
                      </div>
                      <p className="text-[#4F5B53] dark:text-[#B4BEB7]">{rev.comment}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextStatus = isHidden ? 'Publié' : 'Masqué';
                        const res = await safeFetchJson(
                          `/api/admin/reviews/${encodeURIComponent(rev.id)}/moderate`,
                          {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', ...authHeaders() },
                            body: JSON.stringify({
                              itemId: item.id,
                              moderatedStatus: nextStatus,
                            }),
                          },
                          0
                        );
                        if (res.ok) {
                          notify(`Avis ${nextStatus.toLowerCase()}.`);
                          await onRefreshCatalog();
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#113B2B] dark:border-[#D4A537] font-semibold cursor-pointer"
                    >
                      {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      {isHidden ? 'Restaurer' : 'Masquer'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Contact Messages */}
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold">Messages Contact reçus ({contacts.length})</h3>
          {contacts.length === 0 ? (
            <p className="text-[#5B675F] dark:text-[#B4BEB7]">Aucun message reçu via /contact.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {contacts.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 space-y-1"
                >
                  <div className="flex justify-between font-bold">
                    <span>
                      {m.name} ({m.email}) — {m.subject}
                    </span>
                    <span className="font-mono text-[10px] opacity-75">
                      {new Date(m.createdAt).toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <p className="text-[#4F5B53] dark:text-[#DCE3DC]">{m.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // analytics-stats
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#D4A537]" />
            <span>Statistiques &amp; Exports CSV</span>
          </h2>
          <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
            Chiffres réels enregistrés par le serveur (aucun compteur factice) et exports CSV officiels.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D4A537]/60 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Articles publiés</div>
          <div className="text-2xl font-display font-bold mt-1">
            {stats?.totalPublishedItems ?? items.filter((i) => i.status === 'Publié').length}
          </div>
        </div>
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Commandes payées</div>
          <div className="text-2xl font-display font-bold mt-1">{stats?.paidOrdersCount ?? 0}</div>
        </div>
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Revenu vérifié ($)</div>
          <div className="text-2xl font-display font-bold mt-1 font-mono">
            {(stats?.totalRevenueUsd ?? 0).toFixed(2)} $
          </div>
        </div>
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Vues consenties</div>
          <div className="text-2xl font-display font-bold mt-1">{stats?.funnel?.page_view ?? 0}</div>
        </div>
      </div>

      <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-3 text-xs">
        <div className="font-bold text-sm">Exports CSV comptables et administratifs</div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleDownloadCsv('orders')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#113B2B] text-white font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#D4A537]" />
            Exporter Commandes (CSV)
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadCsv('sellers')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#113B2B] text-white font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#D4A537]" />
            Exporter Vendeurs / Boutiques (CSV)
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadCsv('stats')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter Statistiques (CSV)
          </button>
        </div>
      </div>
    </div>
  );
}

interface AdminPaymentsOpsExtrasProps {
  adminSessionToken: string;
  serverOrders: OrderReceipt[];
  onRefreshOrders: () => Promise<void>;
  notify: (msg: string) => void;
}

export function AdminPaymentsOpsExtras({
  adminSessionToken,
  onRefreshOrders,
  notify,
}: AdminPaymentsOpsExtrasProps) {
  const [ticketCodeInput, setTicketCodeInput] = useState('');
  const [checkinResult, setCheckinResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [withdrawals, setWithdrawals] = useState<
    {
      id: string;
      sellerName: string;
      sellerEmail: string;
      amountUsd: number;
      method: string;
      accountInfo: string;
      status: string;
      createdAt: string;
    }[]
  >([]);

  const loadWithdrawals = async () => {
    if (!adminSessionToken) return;
    const res = await safeFetchJson<{ withdrawals?: typeof withdrawals }>(
      '/api/admin/withdrawals',
      { headers: { Authorization: `Bearer ${adminSessionToken}` } },
      0
    );
    if (res.ok && Array.isArray(res.data?.withdrawals)) {
      setWithdrawals(res.data.withdrawals);
    }
  };

  useEffect(() => {
    void loadWithdrawals();
  }, [adminSessionToken]);

  const handleCheckin = async () => {
    const code = ticketCodeInput.trim();
    if (!code) return;
    const res = await safeFetchJson<{
      ok?: boolean;
      error?: string;
      checkin?: { ticketCode: string; checkedInAt: string };
    }>(
      '/api/tickets/checkin',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify({ ticketCode: code }),
      },
      0
    );
    if (res.status === 409) {
      setCheckinResult({
        ok: false,
        message: res.data?.error || 'ALERTE DOUBLON (HTTP 409) : Ce billet QR a déjà été scanné.',
      });
      return;
    }
    if (!res.ok) {
      setCheckinResult({
        ok: false,
        message: res.errorMessage || res.data?.error || 'Billet invalide ou non confirmé.',
      });
      return;
    }
    setCheckinResult({
      ok: true,
      message: `Entrée validée pour ${res.data?.checkin?.ticketCode || code}.`,
    });
    setTicketCodeInput('');
    notify('Check-in QR billet validé (usage unique enregistré).');
  };

  return (
    <div className="space-y-5">
      {/* Scanner Check-in Billet QR (Usage unique 409) */}
      <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-bold text-sm">
          <QrCode className="w-4 h-4 text-[#D4A537]" />
          <span>Contrôle d&apos;entrée Himara Événement · Billet QR (Usage unique anti-doublon)</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={ticketCodeInput}
            onChange={(e) => setTicketCodeInput(e.target.value)}
            placeholder="Code billet ou commande (ex. HIM-XXXX)..."
            className="flex-1 h-9 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => void handleCheckin()}
            className="h-9 px-4 rounded-lg bg-[#113B2B] text-white font-bold cursor-pointer shrink-0"
          >
            Valider le scan d&apos;entrée
          </button>
        </div>
        {checkinResult && (
          <div
            className={`rounded-lg p-3 font-semibold flex items-center gap-2 ${
              checkinResult.ok
                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/40'
                : 'bg-red-500/15 text-red-800 dark:text-red-200 border border-red-500/40'
            }`}
          >
            {checkinResult.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{checkinResult.message}</span>
          </div>
        )}
      </div>

      {/* Demandes de retraits vendeurs */}
      <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Wallet className="w-4 h-4 text-[#D4A537]" />
            <span>Demandes de retrait vendeurs ({withdrawals.length})</span>
          </div>
          <button
            type="button"
            onClick={() => void loadWithdrawals()}
            className="px-3 py-1 rounded-full border border-[#D4A537]/50 font-semibold cursor-pointer"
          >
            Actualiser
          </button>
        </div>
        {withdrawals.length === 0 ? (
          <p className="text-[#5B675F] dark:text-[#B4BEB7]">Aucune demande de retrait reçue.</p>
        ) : (
          <div className="space-y-2">
            {withdrawals.map((wd) => (
              <div
                key={wd.id}
                className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold">
                    {wd.sellerName} ({wd.sellerEmail}) · {wd.amountUsd.toFixed(2)} $ via {wd.method}
                  </div>
                  <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                    Compte : {wd.accountInfo} · Statut : <strong>{wd.status}</strong>
                  </div>
                </div>
                {wd.status === 'En attente' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await safeFetchJson(
                          `/api/admin/withdrawals/${encodeURIComponent(wd.id)}/decision`,
                          {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${adminSessionToken}`,
                            },
                            body: JSON.stringify({ decision: 'Payé' }),
                          },
                          0
                        );
                        if (r.ok) {
                          notify(`Retrait ${wd.id} marqué payé.`);
                          void loadWithdrawals();
                          void onRefreshOrders();
                        }
                      }}
                      className="px-3 py-1 rounded-full bg-[#113B2B] text-white font-semibold cursor-pointer"
                    >
                      Valider &amp; Payer
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await safeFetchJson(
                          `/api/admin/withdrawals/${encodeURIComponent(wd.id)}/decision`,
                          {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${adminSessionToken}`,
                            },
                            body: JSON.stringify({ decision: 'Refusé' }),
                          },
                          0
                        );
                        if (r.ok) {
                          notify(`Retrait ${wd.id} refusé.`);
                          void loadWithdrawals();
                        }
                      }}
                      className="px-3 py-1 rounded-full border border-red-400 text-red-700 dark:text-red-300 font-semibold cursor-pointer"
                    >
                      Refuser
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export async function triggerAdminOrderRefund(
  orderId: string,
  adminSessionToken: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await safeFetchJson<{ error?: string }>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/refund`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminSessionToken}`,
      },
      body: JSON.stringify({ reason: 'Remboursement approuvé par Administrateur' }),
    },
    0
  );
  return { ok: res.ok, error: res.errorMessage || res.data?.error };
}

export async function downloadEncryptedBackupFile(
  backupId: string,
  adminSessionToken: string
): Promise<boolean> {
  const resp = await fetch(
    resolveApiUrl(`/api/admin/backups/${encodeURIComponent(backupId)}/download`),
    {
      headers: { Authorization: `Bearer ${adminSessionToken}` },
      credentials: 'include',
    }
  );
  if (!resp.ok) return false;
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${backupId}.enc.json`;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

export { RotateCcw };
