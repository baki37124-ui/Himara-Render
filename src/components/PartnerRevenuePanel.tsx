import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Landmark,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { safeFetchJson } from '../utils/himaraHelpers';
import { resolveApiUrl } from '../utils/apiClient';
import { triggerSubtleHaptic } from '../utils/haptics';
import { SkeletonLoader } from './SkeletonLoader';
import { CommissionSimulatorCard } from './CommissionSimulatorCard';

interface PartnerBalances {
  pendingUsd: number;
  availableUsd: number;
  reservedWithdrawalUsd: number;
  withdrawnPaidUsd: number;
  negativeDebtUsd: number;
  lifetimeGrossUsd: number;
  lifetimeSiteFeeUsd: number;
  lifetimeProviderFeeUsd: number;
  lifetimeNetPartnerUsd: number;
}

interface PartnerPolicy {
  mode: string;
  minWithdrawalUsd: number;
  maxWithdrawalUsd: number;
  payoutFeePercent: number;
  payoutFeeFixedUsd: number;
  payoutChangeCooldownHours: number;
  holdDaysByBranch: Record<string, number>;
}

interface MaskedPayoutAccount {
  id: string;
  providerType: 'mobile_money' | 'bank' | 'paypal' | 'stripe_connect';
  providerName: string;
  maskedDestination: string;
  beneficiaryName: string;
  verified: boolean;
  isDefault: boolean;
  cooldownUntil?: string;
}

interface PartnerWithdrawalRow {
  id: string;
  status: string;
  requestedUsd: number;
  payoutFeeUsd: number;
  netPayoutUsd: number;
  providerName: string;
  maskedDestination: string;
  adminNote?: string;
  createdAt: string;
}

interface PartnerLedgerRow {
  id: string;
  entryType: string;
  orderId: string;
  itemTitle: string;
  branch?: string;
  grossUsd: number;
  siteFeeUsd: number;
  providerFeeUsd: number;
  partnerDeltaUsd: number;
  released: boolean;
  availableAt?: string;
  createdAt: string;
  note?: string;
}

interface ChartPoint {
  month: string;
  grossUsd: number;
  netUsd: number;
  salesCount: number;
}

interface PartnerFinanceSummaryResponse {
  ok?: boolean;
  balances?: PartnerBalances;
  policy?: PartnerPolicy;
  payoutAccounts?: MaskedPayoutAccount[];
  withdrawals?: PartnerWithdrawalRow[];
  salesLedger?: PartnerLedgerRow[];
  chartSeries?: ChartPoint[];
  error?: string;
}

interface PartnerRevenuePanelProps {
  memberSessionToken: string;
  partnerName?: string;
  partnerEmail?: string;
}

export function PartnerRevenuePanel({
  memberSessionToken,
  partnerName,
  partnerEmail,
}: PartnerRevenuePanelProps) {
  const [subTab, setSubTab] = useState<'revenus' | 'reception' | 'simulateur'>('revenus');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<PartnerFinanceSummaryResponse | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState<'ALL' | 'AVAILABLE' | 'PENDING' | 'WITHDRAWALS'>('ALL');

  // Add receiving account form
  const [providerType, setProviderType] = useState<'mobile_money' | 'bank' | 'paypal' | 'stripe_connect'>('mobile_money');
  const [providerName, setProviderName] = useState('M-Pesa');
  const [destination, setDestination] = useState('');
  const [beneficiaryName, setBeneficiaryName] = useState(partnerName || '');
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountFeedback, setAccountFeedback] = useState('');
  const [verifyTargetId, setVerifyTargetId] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [testPreviewCode, setTestPreviewCode] = useState('');

  // Withdrawal modal
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [selectedPayoutId, setSelectedPayoutId] = useState('');
  const [withdrawAmountUsd, setWithdrawAmountUsd] = useState('');
  const [withdrawAll, setWithdrawAll] = useState(false);
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [withdrawFeedback, setWithdrawFeedback] = useState('');

  // Simulator controls
  const [simPriceUsd, setSimPriceUsd] = useState('25');
  const [simBranch, setSimBranch] = useState<'evenement' | 'app' | 'kiosque'>('evenement');

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (memberSessionToken && memberSessionToken !== 'cookie-session') {
      h['x-himara-member-token'] = memberSessionToken;
    }
    return h;
  }, [memberSessionToken]);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await safeFetchJson<PartnerFinanceSummaryResponse>(
        '/api/partner/finance/summary',
        { headers: authHeaders },
        1
      );
      if (!res.ok || !res.data) {
        setError(res.errorMessage || res.data?.error || 'Impossible de charger vos revenus.');
        return;
      }
      setSummary(res.data);
      const firstVerified =
        res.data.payoutAccounts?.find((a) => a.isDefault && a.verified) ||
        res.data.payoutAccounts?.find((a) => a.verified) ||
        res.data.payoutAccounts?.[0];
      if (firstVerified && !selectedPayoutId) {
        setSelectedPayoutId(firstVerified.id);
      }
    } finally {
      setLoading(false);
    }
  }, [authHeaders, selectedPayoutId]);

  useEffect(() => {
    if (memberSessionToken) {
      void loadSummary();
    }
  }, [memberSessionToken, loadSummary]);

  const handleAddAccount = async (e: FormEvent) => {
    e.preventDefault();
    setAccountBusy(true);
    setAccountFeedback('');
    setTestPreviewCode('');
    try {
      const res = await safeFetchJson<{
        ok?: boolean;
        account?: MaskedPayoutAccount;
        testPreviewCode?: string;
        cooldownAppliedHours?: number;
        error?: string;
      }>(
        '/api/partner/payout-accounts',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({
            providerType,
            providerName,
            destination: destination.trim(),
            beneficiaryName: beneficiaryName.trim() || partnerName || 'Partenaire Himara',
            setAsDefault: true,
          }),
        },
        0
      );
      if (!res.ok || !res.data?.account) {
        setAccountFeedback(res.errorMessage || res.data?.error || 'Ajout impossible.');
        return;
      }
      setDestination('');
      setVerifyTargetId(res.data.account.id);
      if (res.data.testPreviewCode) {
        setTestPreviewCode(res.data.testPreviewCode);
      }
      setAccountFeedback(
        res.data.cooldownAppliedHours && res.data.cooldownAppliedHours > 0
          ? `Compte enregistré et chiffré. Saisissez le code envoyé par e-mail pour le vérifier (délai de sécurité ${res.data.cooldownAppliedHours}h avant retrait).`
          : 'Compte enregistré et chiffré. Saisissez le code de confirmation envoyé à votre e-mail.'
      );
      await loadSummary();
    } finally {
      setAccountBusy(false);
    }
  };

  const handleVerifyAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifyTargetId || !verifyCode.trim()) return;
    setAccountBusy(true);
    setAccountFeedback('');
    try {
      const res = await safeFetchJson<{ ok?: boolean; error?: string }>(
        `/api/partner/payout-accounts/${encodeURIComponent(verifyTargetId)}/verify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ code: verifyCode.trim() }),
        },
        0
      );
      if (!res.ok) {
        setAccountFeedback(res.errorMessage || res.data?.error || 'Code invalide ou expiré.');
        return;
      }
      triggerSubtleHaptic();
      setVerifyTargetId(null);
      setVerifyCode('');
      setTestPreviewCode('');
      setAccountFeedback('Compte de réception vérifié avec succès.');
      await loadSummary();
    } finally {
      setAccountBusy(false);
    }
  };

  const handleWithdrawSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setWithdrawBusy(true);
    setWithdrawFeedback('');
    try {
      const idempotencyKey = `WDR-UI-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await safeFetchJson<{
        ok?: boolean;
        withdrawal?: PartnerWithdrawalRow;
        error?: string;
      }>(
        '/api/partner/withdrawals/request',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'idempotency-key': idempotencyKey,
            ...authHeaders,
          },
          body: JSON.stringify({
            payoutAccountId: selectedPayoutId,
            withdrawAll,
            amountUsd: withdrawAll ? undefined : Number(withdrawAmountUsd),
            idempotencyKey,
          }),
        },
        0
      );
      if (!res.ok || !res.data?.withdrawal) {
        setWithdrawFeedback(res.errorMessage || res.data?.error || 'Demande impossible.');
        return;
      }
      triggerSubtleHaptic();
      setWithdrawFeedback(
        `Retrait ${res.data.withdrawal.id} enregistré (${res.data.withdrawal.status}) — Net : ${res.data.withdrawal.netPayoutUsd.toFixed(2)} $.`
      );
      setWithdrawAmountUsd('');
      setWithdrawAll(false);
      await loadSummary();
    } finally {
      setWithdrawBusy(false);
    }
  };

  const handleDownloadCsv = async () => {
    const resp = await fetch(resolveApiUrl('/api/partner/finance/export.csv'), {
      headers: authHeaders,
      credentials: 'include',
    });
    if (!resp.ok) return;
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'himara-mes-revenus.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadStatement = () => {
    if (!summary?.balances) return;
    const b = summary.balances;
    const rows = (summary.salesLedger || [])
      .slice(0, 60)
      .map(
        (l) =>
          `<tr><td>${new Date(l.createdAt).toLocaleDateString('fr-FR')}</td><td>${l.orderId}</td><td>${l.itemTitle}</td><td>${l.grossUsd.toFixed(2)} $</td><td>${l.siteFeeUsd.toFixed(2)} $</td><td>${l.partnerDeltaUsd.toFixed(2)} $</td><td>${l.released ? 'Disponible' : 'En attente'}</td></tr>`
      )
      .join('');
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Relevé Partenaire Himara Render</title><style>body{font-family:sans-serif;padding:32px;color:#111}h1{color:#113B2B}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:8px;font-size:12px;text-align:left}th{background:#f4f3eb}</style></head><body><h1>Relevé de revenus partenaire — Himara Render</h1><p>Partenaire : ${partnerName || ''} (${partnerEmail || ''}) — Généré le ${new Date().toLocaleString('fr-FR')}</p><p><strong>Disponible :</strong> ${b.availableUsd.toFixed(2)} $ · <strong>En attente :</strong> ${b.pendingUsd.toFixed(2)} $ · <strong>Déjà payé :</strong> ${b.withdrawnPaidUsd.toFixed(2)} $</p><table><thead><tr><th>Date</th><th>Réf.</th><th>Article</th><th>Brut</th><th>Commission</th><th>Net partenaire</th><th>Statut</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `releve-revenus-himara-${new Date().toISOString().slice(0, 10)}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (loading && !summary) {
    return <SkeletonLoader variant="card" count={3} />;
  }

  if (error && !summary) {
    return (
      <div className="rounded-xl border border-red-400/50 bg-red-950/15 p-5 text-xs sm:text-sm space-y-2">
        <p className="font-semibold text-red-700 dark:text-red-300">{error}</p>
        <button
          type="button"
          onClick={() => void loadSummary()}
          className="min-h-[40px] px-4 rounded-lg bg-[#113B2B] text-white text-xs font-bold cursor-pointer"
        >
          Réessayer
        </button>
      </div>
    );
  }

  const balances = summary?.balances;
  const policy = summary?.policy;
  const payoutAccounts = summary?.payoutAccounts || [];
  const withdrawals = summary?.withdrawals || [];
  const salesLedger = summary?.salesLedger || [];
  const chartSeries = summary?.chartSeries || [];

  const filteredLedger = salesLedger.filter((row) => {
    if (ledgerFilter === 'AVAILABLE') return row.released && row.partnerDeltaUsd >= 0;
    if (ledgerFilter === 'PENDING') return !row.released;
    return true;
  });

  const maxChartNet = Math.max(1, ...chartSeries.map((c) => Math.max(c.grossUsd, c.netUsd)));

  return (
    <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#17231D]/10 dark:border-white/10 pb-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#D4A537]" />
            <span>Mes revenus &amp; versements partenaires</span>
          </h2>
          <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
            Grand livre comptable automatisé en centimes entiers · Règles hiérarchiques &amp; protection anti-double crédit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('revenus')}
            className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold cursor-pointer ${
              subTab === 'revenus' ? 'bg-[#113B2B] text-[#D4A537]' : 'border border-[#D4A537]/40'
            }`}
          >
            Mes revenus
          </button>
          <button
            type="button"
            onClick={() => setSubTab('reception')}
            className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold cursor-pointer ${
              subTab === 'reception' ? 'bg-[#113B2B] text-[#D4A537]' : 'border border-[#D4A537]/40'
            }`}
          >
            Mon compte de réception ({payoutAccounts.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('simulateur')}
            className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold cursor-pointer ${
              subTab === 'simulateur' ? 'bg-[#113B2B] text-[#D4A537]' : 'border border-[#D4A537]/40'
            }`}
          >
            Simulateur de part
          </button>
          <button
            type="button"
            onClick={() => void loadSummary()}
            aria-label="Actualiser les revenus"
            className="min-h-[40px] px-3 rounded-full border border-[#D4A537]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>
        </div>
      </div>

      {balances && balances.negativeDebtUsd > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/60 bg-red-950/20 p-4 flex items-start gap-3 text-xs sm:text-sm"
        >
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div>
            <strong className="block text-red-700 dark:text-red-300">
              Solde négatif suite à remboursement / litige : -{balances.negativeDebtUsd.toFixed(2)} $
            </strong>
            <span className="text-[#4F5B53] dark:text-[#C8D1CB]">
              Les retraits sont automatiquement suspendus jusqu&apos;à couverture complète par vos prochaines ventes.
            </span>
          </div>
        </div>
      )}

      {subTab === 'revenus' && balances && (
        <div className="space-y-6">
          {/* Soldes principaux */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30">
              <span className="text-[#5B675F] dark:text-[#B4BEB7] flex items-center gap-1.5 mb-1">
                <Clock className="w-3.5 h-3.5 text-[#D4A537]" />
                En attente (maturation)
              </span>
              <strong className="font-mono text-lg">{balances.pendingUsd.toFixed(2)} $</strong>
            </div>
            <div className="p-4 rounded-xl bg-[#113B2B] text-white border border-[#D4A537]">
              <span className="text-[#D4A537] flex items-center gap-1.5 mb-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Disponible au retrait
              </span>
              <strong className="font-mono text-lg">{balances.availableUsd.toFixed(2)} $</strong>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30">
              <span className="text-[#5B675F] dark:text-[#B4BEB7] block mb-1">
                En cours / réservé
              </span>
              <strong className="font-mono text-lg">{balances.reservedWithdrawalUsd.toFixed(2)} $</strong>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30">
              <span className="text-[#5B675F] dark:text-[#B4BEB7] block mb-1">
                Déjà versé (cumul)
              </span>
              <strong className="font-mono text-lg">{balances.withdrawnPaidUsd.toFixed(2)} $</strong>
            </div>
          </div>

          {/* Actions rapides */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setWithdrawFeedback('');
                  setWithdrawModalOpen(true);
                }}
                disabled={balances.availableUsd <= 0}
                className="min-h-[44px] px-5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ArrowDownToLine className="w-4 h-4" />
                <span>Retirer mes revenus</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadCsv()}
                className="min-h-[44px] px-4 rounded-full border border-[#17231D]/25 dark:border-white/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadStatement}
                className="min-h-[44px] px-4 rounded-full border border-[#17231D]/25 dark:border-white/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Relevé détaillé</span>
              </button>
            </div>
            {policy && (
              <span className="text-[11px] font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                Min. {policy.minWithdrawalUsd.toFixed(2)} $ · Max. {policy.maxWithdrawalUsd.toFixed(2)} $ · Mode : {policy.mode}
              </span>
            )}
          </div>

          {/* Graphique simple ou message honnête */}
          <div className="rounded-xl border border-[#17231D]/10 dark:border-white/10 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#113B2B] dark:text-[#D4A537]">
              <BarChart3 className="w-4 h-4" />
              <span>Évolution mensuelle des revenus</span>
            </div>
            {chartSeries.length < 2 ? (
              <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7] py-4 text-center">
                Pas assez de données pour afficher le graphique (au moins 2 mois d&apos;activité requis).
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-2 items-end">
                {chartSeries.slice(-6).map((pt) => {
                  const pct = Math.max(8, Math.round((pt.netUsd / maxChartNet) * 100));
                  return (
                    <div key={pt.month} className="space-y-1.5 text-center">
                      <div className="h-24 flex items-end justify-center bg-[#FAF9F4] dark:bg-[#0D1914] rounded-lg p-2">
                        <div
                          className="w-8 rounded-t bg-[#113B2B] dark:bg-[#D4A537]"
                          style={{ height: `${pct}%` }}
                          title={`Net : ${pt.netUsd.toFixed(2)} $ (${pt.salesCount} vente(s))`}
                        />
                      </div>
                      <div className="font-mono text-[11px] font-bold">{pt.netUsd.toFixed(2)} $</div>
                      <div className="text-[10px] text-[#5B675F] dark:text-[#B4BEB7]">{pt.month}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tableau historique des ventes / mouvements */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#113B2B] dark:text-[#D4A537]">
                Historique comptable ({filteredLedger.length})
              </h3>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {(
                  [
                    { id: 'ALL', label: 'Tout' },
                    { id: 'AVAILABLE', label: 'Disponibles' },
                    { id: 'PENDING', label: 'En attente' },
                    { id: 'WITHDRAWALS', label: `Retraits (${withdrawals.length})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLedgerFilter(f.id)}
                    className={`min-h-[34px] px-3 rounded-full font-semibold cursor-pointer ${
                      ledgerFilter === f.id
                        ? 'bg-[#D4A537] text-[#17231D]'
                        : 'border border-[#17231D]/20 dark:border-white/20'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {ledgerFilter === 'WITHDRAWALS' ? (
              withdrawals.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D4A537]/40 p-6 text-center text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                  Aucune demande de retrait effectuée pour le moment.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#17231D]/10 dark:border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF9F4] dark:bg-[#1A2B23] border-b border-[#17231D]/10 dark:border-white/10">
                      <tr>
                        <th className="p-3">Date / Réf.</th>
                        <th className="p-3">Compte</th>
                        <th className="p-3">Demandé</th>
                        <th className="p-3">Net versé</th>
                        <th className="p-3">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#17231D]/10 dark:divide-white/10">
                      {withdrawals.map((w) => (
                        <tr key={w.id}>
                          <td className="p-3 font-mono">
                            <div>{w.id}</div>
                            <div className="text-[10px] opacity-70">
                              {new Date(w.createdAt).toLocaleString('fr-FR')}
                            </div>
                          </td>
                          <td className="p-3">
                            {w.providerName} · {w.maskedDestination}
                          </td>
                          <td className="p-3 font-mono">{w.requestedUsd.toFixed(2)} $</td>
                          <td className="p-3 font-mono font-bold">{w.netPayoutUsd.toFixed(2)} $</td>
                          <td className="p-3">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                w.status === 'Payé'
                                  ? 'bg-[#113B2B] text-[#D4A537]'
                                  : w.status === 'À vérifier'
                                    ? 'bg-amber-500 text-[#17231D]'
                                    : w.status === 'Refusé'
                                      ? 'bg-red-800 text-white'
                                      : 'bg-[#D4A537]/25 text-[#17231D] dark:text-[#D4A537]'
                              }`}
                            >
                              {w.status}
                            </span>
                            {w.adminNote && (
                              <div className="text-[10px] opacity-80 mt-0.5">{w.adminNote}</div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : filteredLedger.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4A537]/40 p-6 text-center text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                Aucune écriture de revenu enregistrée dans cette vue.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#17231D]/10 dark:border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F4] dark:bg-[#1A2B23] border-b border-[#17231D]/10 dark:border-white/10">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Article / Opération</th>
                      <th className="p-3">Brut</th>
                      <th className="p-3">Commission site</th>
                      <th className="p-3">Part partenaire</th>
                      <th className="p-3">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#17231D]/10 dark:divide-white/10">
                    {filteredLedger.slice(0, 50).map((row) => (
                      <tr key={row.id}>
                        <td className="p-3 font-mono whitespace-nowrap">
                          {new Date(row.createdAt).toLocaleDateString('fr-FR')}
                        </td>
                        <td className="p-3">
                          <div className="font-semibold">{row.itemTitle}</div>
                          <div className="text-[10px] font-mono opacity-75">
                            {row.orderId} · {row.entryType}
                          </div>
                        </td>
                        <td className="p-3 font-mono">{row.grossUsd.toFixed(2)} $</td>
                        <td className="p-3 font-mono">{row.siteFeeUsd.toFixed(2)} $</td>
                        <td
                          className={`p-3 font-mono font-bold ${
                            row.partnerDeltaUsd < 0 ? 'text-red-600 dark:text-red-400' : ''
                          }`}
                        >
                          {row.partnerDeltaUsd >= 0 ? '+' : ''}
                          {row.partnerDeltaUsd.toFixed(2)} $
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              row.released
                                ? 'bg-[#113B2B] text-[#D4A537]'
                                : 'bg-[#D4A537]/25 text-[#17231D] dark:text-[#D4A537]'
                            }`}
                          >
                            {row.released ? 'Disponible' : 'En attente'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'reception' && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/35 p-4 text-xs flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#D4A537] shrink-0 mt-0.5" />
            <div>
              Vos coordonnées de versement sont chiffrées côté serveur, masquées à l&apos;affichage et
              protégées par code de confirmation par e-mail ainsi qu&apos;un délai de sécurité après modification.
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {payoutAccounts.length === 0 ? (
              <div className="md:col-span-2 rounded-xl border border-dashed border-[#D4A537]/40 p-6 text-center text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                Aucun compte de réception enregistré. Ajoutez votre compte Mobile Money, banque ou PayPal ci-dessous.
              </div>
            ) : (
              payoutAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="rounded-xl border border-[#D4A537]/40 p-4 flex flex-col justify-between gap-3 bg-white dark:bg-[#13201A]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm flex items-center gap-1.5">
                        <Landmark className="w-4 h-4 text-[#D4A537]" />
                        {acc.providerName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          acc.verified
                            ? 'bg-[#113B2B] text-[#D4A537]'
                            : 'bg-amber-500 text-[#17231D]'
                        }`}
                      >
                        {acc.verified ? 'Vérifié' : 'À vérifier par code'}
                      </span>
                    </div>
                    <div className="font-mono text-xs">{acc.maskedDestination}</div>
                    <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                      Titulaire : {acc.beneficiaryName} {acc.isDefault ? '· Compte par défaut' : ''}
                    </div>
                    {acc.cooldownUntil && new Date(acc.cooldownUntil).getTime() > Date.now() && (
                      <div className="text-[11px] text-amber-600 dark:text-amber-300 flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>
                          Délai de sécurité actif jusqu&apos;au{' '}
                          {new Date(acc.cooldownUntil).toLocaleString('fr-FR')}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#17231D]/10 dark:border-white/10 text-xs">
                    {!acc.verified && (
                      <button
                        type="button"
                        onClick={() => setVerifyTargetId(acc.id)}
                        className="px-3 py-1.5 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
                      >
                        Saisir le code
                      </button>
                    )}
                    {!acc.isDefault && (
                      <button
                        type="button"
                        onClick={async () => {
                          await safeFetchJson(
                            `/api/partner/payout-accounts/${encodeURIComponent(acc.id)}/default`,
                            { method: 'POST', headers: authHeaders },
                            0
                          );
                          await loadSummary();
                        }}
                        className="px-3 py-1.5 rounded-full border border-[#D4A537]/50 font-semibold cursor-pointer"
                      >
                        Définir par défaut
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await safeFetchJson(
                          `/api/partner/payout-accounts/${encodeURIComponent(acc.id)}`,
                          { method: 'DELETE', headers: authHeaders },
                          0
                        );
                        await loadSummary();
                      }}
                      className="ml-auto p-1.5 rounded-lg text-red-600 hover:bg-red-500/10 cursor-pointer"
                      aria-label="Supprimer ce compte"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {verifyTargetId && (
            <form
              onSubmit={(e) => void handleVerifyAccount(e)}
              className="rounded-xl border border-[#D4A537] bg-[#FAF9F4] dark:bg-[#1A2B23] p-4 space-y-3 text-xs"
            >
              <div className="font-bold">Confirmer ce compte avec le code envoyé par e-mail</div>
              {testPreviewCode && (
                <div className="font-mono text-[#113B2B] dark:text-[#D4A537]">
                  Code Mode Test : <strong>{testPreviewCode}</strong>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="Code à 6 chiffres"
                  className="h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-white dark:bg-[#0D1914] font-mono"
                />
                <button
                  type="submit"
                  disabled={accountBusy}
                  className="min-h-[40px] px-4 rounded-full bg-[#113B2B] text-[#D4A537] font-bold cursor-pointer"
                >
                  Confirmer
                </button>
                <button
                  type="button"
                  onClick={() => setVerifyTargetId(null)}
                  className="min-h-[40px] px-3 underline cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            </form>
          )}

          <form onSubmit={(e) => void handleAddAccount(e)} className="space-y-3 pt-2 border-t border-[#17231D]/10 dark:border-white/10">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#113B2B] dark:text-[#D4A537] flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>Ajouter un compte de réception</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <select
                value={providerType}
                onChange={(e) => {
                  const val = e.target.value as 'mobile_money' | 'bank' | 'paypal' | 'stripe_connect';
                  setProviderType(val);
                  if (val === 'mobile_money') setProviderName('M-Pesa');
                  else if (val === 'paypal') setProviderName('PayPal');
                  else if (val === 'bank') setProviderName('Virement bancaire');
                  else setProviderName('Stripe Connect');
                }}
                className="min-h-[44px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
              >
                <option value="mobile_money">Mobile Money</option>
                <option value="bank">Virement bancaire / IBAN</option>
                <option value="paypal">PayPal</option>
                <option value="stripe_connect">Stripe Connect</option>
              </select>
              <input
                type="text"
                required
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                placeholder="Opérateur / Banque"
                className="min-h-[44px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
              />
              <input
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Numéro / IBAN / E-mail PayPal"
                className="min-h-[44px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] font-mono"
              />
              <input
                type="text"
                required
                value={beneficiaryName}
                onChange={(e) => setBeneficiaryName(e.target.value)}
                placeholder="Nom du titulaire"
                className="min-h-[44px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
              />
            </div>
            <button
              type="submit"
              disabled={accountBusy}
              className="min-h-[44px] px-5 rounded-full bg-[#113B2B] hover:bg-[#19543D] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {accountBusy ? 'Enregistrement...' : 'Enregistrer et recevoir le code'}
            </button>
            {accountFeedback && (
              <p className="text-xs font-semibold text-[#113B2B] dark:text-[#D4A537]">
                {accountFeedback}
              </p>
            )}
          </form>
        </div>
      )}

      {subTab === 'simulateur' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#D4A537]/40 bg-white dark:bg-[#13201A] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1 block">
              <span className="font-bold">Branche simulée</span>
              <select
                value={simBranch}
                onChange={(e) =>
                  setSimBranch(e.target.value as 'evenement' | 'app' | 'kiosque')
                }
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
              >
                <option value="evenement">Himara Événement (contrat 7 %)</option>
                <option value="app">Himara App&apos;s (formule standard 15 %)</option>
                <option value="kiosque">Himara Kiosque (formule standard 15 %)</option>
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-bold">Prix de vente simulé ($)</span>
              <input
                type="number"
                min={1}
                step="0.5"
                value={simPriceUsd}
                onChange={(e) => setSimPriceUsd(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
              />
            </label>
          </div>
          <CommissionSimulatorCard
            priceUsd={Math.max(0, Number(simPriceUsd) || 0)}
            branch={simBranch}
            commissionRatePercent={simBranch === 'evenement' ? 7 : 15}
          />
        </div>
      )}

      {/* Modal Retirer mes revenus */}
      {withdrawModalOpen && balances && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#13201A] border border-[#D4A537] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold">Retirer mes revenus</h3>
              <button
                type="button"
                onClick={() => setWithdrawModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] p-3 text-xs flex items-center justify-between">
              <span>Solde disponible :</span>
              <strong className="font-mono text-base text-[#113B2B] dark:text-[#D4A537]">
                {balances.availableUsd.toFixed(2)} $
              </strong>
            </div>

            {payoutAccounts.filter((a) => a.verified).length === 0 ? (
              <div className="text-xs text-amber-700 dark:text-amber-300 space-y-2">
                <p>Vous devez d&apos;abord ajouter et vérifier un compte de réception.</p>
                <button
                  type="button"
                  onClick={() => {
                    setWithdrawModalOpen(false);
                    setSubTab('reception');
                  }}
                  className="min-h-[40px] px-4 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
                >
                  Configurer mon compte de réception
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleWithdrawSubmit(e)} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold mb-1">Compte de réception vérifié</label>
                  <select
                    value={selectedPayoutId}
                    onChange={(e) => setSelectedPayoutId(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
                  >
                    {payoutAccounts
                      .filter((a) => a.verified)
                      .map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.providerName} · {acc.maskedDestination} ({acc.beneficiaryName})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold">Montant à retirer (USD)</label>
                    <button
                      type="button"
                      onClick={() => {
                        setWithdrawAll(true);
                        setWithdrawAmountUsd(balances.availableUsd.toFixed(2));
                      }}
                      className="text-[#113B2B] dark:text-[#D4A537] font-bold underline cursor-pointer"
                    >
                      Tout retirer ({balances.availableUsd.toFixed(2)} $)
                    </button>
                  </div>
                  <input
                    type="number"
                    min={policy?.minWithdrawalUsd || 1}
                    max={balances.availableUsd}
                    step="0.01"
                    required
                    value={withdrawAmountUsd}
                    onChange={(e) => {
                      setWithdrawAll(false);
                      setWithdrawAmountUsd(e.target.value);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] font-mono"
                  />
                </div>

                {withdrawFeedback && (
                  <div className="p-3 rounded-lg bg-[#113B2B] text-[#D4A537] font-semibold">
                    {withdrawFeedback}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={withdrawBusy}
                    className="flex-1 min-h-[44px] px-4 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer disabled:opacity-60"
                  >
                    {withdrawBusy ? 'Envoi...' : 'Confirmer le retrait'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWithdrawModalOpen(false)}
                    className="min-h-[44px] px-4 rounded-full border border-[#17231D]/25 dark:border-white/25 font-semibold cursor-pointer"
                  >
                    Fermer
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
