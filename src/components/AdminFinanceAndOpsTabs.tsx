import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  FlaskConical,
  MessageSquare,
  RefreshCw,
  Scale,
  ShieldAlert,
  Unlock,
  Wallet,
} from 'lucide-react';
import { safeFetchJson } from '../utils/himaraHelpers';

interface CommissionRuleSpec {
  id: string;
  scope: 'global' | 'branch' | 'category' | 'partner';
  scopeKey: string;
  label: string;
  percentBps: number;
  fixedCents: number;
  minCommissionCents: number;
  maxCommissionCents: number;
  promoZeroStart?: string;
  promoZeroEnd?: string;
  feeBearer: 'site' | 'partner' | 'split';
  active: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

interface PartnerFinanceConfig {
  defaultFeeBearer: 'site' | 'partner' | 'split';
  providerFees: {
    providerPercentBps: number;
    providerFixedCents: number;
    payoutPercentBps: number;
    payoutFixedCents: number;
  };
  payoutPolicy: {
    mode: 'auto' | 'semi_auto' | 'manual';
    autoThresholdCents: number;
    minWithdrawalCents: number;
    maxWithdrawalCents: number;
    dailyLimitCents: number;
    monthlyLimitCents: number;
    maxDailyCount: number;
    payoutChangeCooldownHours: number;
    newPartnerAgeDays: number;
    newPartnerMaxWithdrawalCents: number;
    defaultHoldDays: number;
    holdDaysByBranch: Record<string, number>;
    accountDeleteDelayHours: number;
    requireEmailCodeForPayoutAccount: boolean;
  };
  rules: CommissionRuleSpec[];
  updatedAt?: string;
  updatedBy?: string;
}

interface PartnerWithdrawalRow {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerEmail?: string;
  providerName: string;
  maskedDestination: string;
  requestedUsd: number;
  payoutFeeUsd: number;
  netPayoutUsd: number;
  modeUsed: string;
  status: string;
  pspTransferRef?: string;
  adminNote?: string;
  fraudSignals: string[];
  createdAt: string;
}

interface PendingLedgerRow {
  id: string;
  orderId: string;
  partnerId: string;
  partnerEmail?: string;
  itemTitle?: string;
  branch?: string;
  grossUsd: number;
  partnerDeltaUsd: number;
  releaseAt?: string;
  createdAt: string;
}

interface FraudAlertRow {
  id: string;
  timestamp: string;
  partnerId: string;
  partnerEmail?: string;
  signalCode: string;
  severity: 'info' | 'warning' | 'critical';
  details: string;
  resolved?: boolean;
}

interface ReconciliationRow {
  id: string;
  runAt: string;
  actor: string;
  ordersChecked: number;
  paidOrdersMissingLedger: string[];
  discrepancies: { orderId: string; reason: string }[];
  totals: {
    grossCents: number;
    siteFeeCents: number;
    partnerGrossEarnedCents: number;
    partnerPendingCents: number;
    partnerAvailableCents: number;
    partnerWithdrawnPaidCents: number;
    equationDeltaCents: number;
  };
}

interface AdminFinancePartnersTabProps {
  adminSessionToken: string;
  notify: (msg: string) => void;
}

export function AdminFinancePartnersTab({
  adminSessionToken,
  notify,
}: AdminFinancePartnersTabProps) {
  const [busy, setBusy] = useState(false);
  const [appEnv, setAppEnv] = useState<string>('production');
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [configDraft, setConfigDraft] = useState<PartnerFinanceConfig | null>(null);
  const [withdrawals, setWithdrawals] = useState<PartnerWithdrawalRow[]>([]);
  const [pendingReleases, setPendingReleases] = useState<PendingLedgerRow[]>([]);
  const [fraudAlerts, setFraudAlerts] = useState<FraudAlertRow[]>([]);
  const [reconRuns, setReconRuns] = useState<ReconciliationRow[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  // New rule builder
  const [newRuleScope, setNewRuleScope] = useState<CommissionRuleSpec['scope']>('branch');
  const [newRuleKey, setNewRuleKey] = useState('evenement');
  const [newRuleLabel, setNewRuleLabel] = useState('');
  const [newRulePercent, setNewRulePercent] = useState('7');
  const [newRuleBearer, setNewRuleBearer] = useState<'site' | 'partner' | 'split'>('site');

  // Test simulator
  const [simBranch, setSimBranch] = useState('evenement');
  const [simPriceUsd, setSimPriceUsd] = useState('50');
  const [simPartnerEmail, setSimPartnerEmail] = useState('partenaire-test@himara.local');
  const [simResult, setSimResult] = useState<string>('');

  const authHeaders = () => ({
    Authorization: `Bearer ${adminSessionToken}`,
  });

  const loadDashboard = async () => {
    if (!adminSessionToken) return;
    setBusy(true);
    try {
      const res = await safeFetchJson<{
        ok?: boolean;
        appEnv?: string;
        config?: PartnerFinanceConfig;
        pendingWithdrawalsCount?: number;
        withdrawals?: PartnerWithdrawalRow[];
        pendingLedgerReleases?: PendingLedgerRow[];
        fraudAlerts?: FraudAlertRow[];
        reconciliationRuns?: ReconciliationRow[];
      }>('/api/admin/finance/dashboard', { headers: authHeaders() }, 0);
      if (res.ok && res.data) {
        if (res.data.appEnv) setAppEnv(res.data.appEnv);
        if (res.data.config) setConfigDraft(res.data.config);
        setPendingCount(Number(res.data.pendingWithdrawalsCount ?? 0));
        if (Array.isArray(res.data.withdrawals)) setWithdrawals(res.data.withdrawals);
        if (Array.isArray(res.data.pendingLedgerReleases)) {
          setPendingReleases(res.data.pendingLedgerReleases);
        }
        if (Array.isArray(res.data.fraudAlerts)) setFraudAlerts(res.data.fraudAlerts);
        if (Array.isArray(res.data.reconciliationRuns)) setReconRuns(res.data.reconciliationRuns);
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, [adminSessionToken]);

  const handleSaveConfig = async () => {
    if (!configDraft) return;
    setBusy(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean; config?: PartnerFinanceConfig; error?: string }>(
        '/api/admin/finance/config',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({
            config: configDraft,
            note: 'Mise à jour règles commission & versements depuis Finance Partenaires',
          }),
        },
        0
      );
      if (res.ok && res.data?.config) {
        setConfigDraft(res.data.config);
        notify('Configuration financière partenaire enregistrée et auditée.');
      } else {
        notify(res.errorMessage || res.data?.error || 'Échec sauvegarde finance.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawalDecision = async (
    id: string,
    decision: 'approve' | 'reject' | 'request_info' | 'mark_verified_paid'
  ) => {
    const note = (reviewNotes[id] || '').trim();
    if (decision === 'reject' && note.length < 3) {
      notify('Un motif clair (3+ caractères) est obligatoire pour refuser un retrait.');
      return;
    }
    setBusy(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean; error?: string }>(
        `/api/admin/withdrawals/${encodeURIComponent(id)}/review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({ decision, note }),
        },
        0
      );
      if (res.ok) {
        notify(`Décision « ${decision} » appliquée au retrait ${id}.`);
        await loadDashboard();
      } else {
        notify(res.errorMessage || res.data?.error || 'Décision refusée par le serveur.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseEarly = async (ledgerEntryId: string) => {
    setBusy(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean; error?: string }>(
        '/api/admin/finance/release-early',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({
            ledgerEntryId,
            note: 'Libération anticipée validée par Administrateur',
          }),
        },
        0
      );
      if (res.ok) {
        notify(`Écriture ${ledgerEntryId} libérée dans le solde disponible du partenaire.`);
        await loadDashboard();
      } else {
        notify(res.errorMessage || res.data?.error || 'Libération impossible.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRunReconciliation = async () => {
    setBusy(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean; report?: ReconciliationRow; error?: string }>(
        '/api/admin/reconciliation',
        {
          method: 'POST',
          headers: authHeaders(),
        },
        0
      );
      if (res.ok && res.data?.report) {
        const rep = res.data.report;
        notify(
          `Réconciliation terminée : ${rep.ordersChecked} commande(s) contrôlée(s) · Écart = ${(
            rep.totals.equationDeltaCents / 100
          ).toFixed(2)} $.`
        );
        await loadDashboard();
      } else {
        notify(res.errorMessage || res.data?.error || 'Erreur lors de la réconciliation.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddRule = (e: FormEvent) => {
    e.preventDefault();
    if (!configDraft || !newRuleKey.trim()) return;
    const pct = Math.max(0, Math.min(80, Number(newRulePercent) || 0));
    const created: CommissionRuleSpec = {
      id: `rule-${Date.now()}`,
      scope: newRuleScope,
      scopeKey: newRuleKey.trim().toLowerCase(),
      label: newRuleLabel.trim() || `Règle ${newRuleScope} (${newRuleKey.trim()})`,
      percentBps: Math.round(pct * 100),
      fixedCents: 0,
      minCommissionCents: 0,
      maxCommissionCents: 0,
      feeBearer: newRuleBearer,
      active: true,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Admin',
    };
    setConfigDraft({
      ...configDraft,
      rules: [created, ...configDraft.rules],
    });
    setNewRuleLabel('');
    notify('Règle ajoutée au brouillon : cliquez sur « Enregistrer la configuration finance » pour activer.');
  };

  const handleSimulateTestSale = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setSimResult('');
    try {
      const res = await safeFetchJson<{
        ok?: boolean;
        error?: string;
        order?: { id: string; totalUsd: number };
        splitResult?: { recordedEntries?: number };
      }>(
        '/api/admin/test-simulate-sale',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({
            branch: simBranch,
            priceUsd: Math.max(1, Number(simPriceUsd) || 25),
            partnerEmail: simPartnerEmail.trim() || 'partenaire-test@himara.local',
          }),
        },
        0
      );
      if (res.ok && res.data?.order) {
        setSimResult(
          `Vente simulée ${res.data.order.id} (${res.data.order.totalUsd.toFixed(2)} $ sur branche « ${simBranch} ») enregistrée au grand livre.`
        );
        await loadDashboard();
      } else {
        setSimResult(res.errorMessage || res.data?.error || 'Simulation refusée.');
      }
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full h-9 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <Coins className="w-5 h-5 text-[#D4A537]" />
            <span>Finance Partenaires, Grand Livre &amp; Versements</span>
          </h2>
          <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
            Calculs en centimes entiers, règles hiérarchiques (dont Himara Événement à 7 %), file
            de retraits avec contrôle anti-fraude et réconciliation comptable.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D4A537]/60 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Retraits à traiter / vérifier</div>
          <div className="text-2xl font-display font-bold mt-1 text-[#D4A537]">{pendingCount}</div>
        </div>
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Ventes en attente de libération</div>
          <div className="text-2xl font-display font-bold mt-1">{pendingReleases.length}</div>
        </div>
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Alertes anti-fraude</div>
          <div className="text-2xl font-display font-bold mt-1">{fraudAlerts.length}</div>
        </div>
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Dernier écart réconciliation</div>
          <div className="text-2xl font-display font-bold mt-1 font-mono">
            {reconRuns[0] ? `${(reconRuns[0].totals.equationDeltaCents / 100).toFixed(2)} $` : '—'}
          </div>
        </div>
      </div>

      {/* Withdrawals Review Queue */}
      <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#D4A537]" />
            <span>File des demandes de retrait partenaires ({withdrawals.length})</span>
          </h3>
        </div>
        {withdrawals.length === 0 ? (
          <p className="text-[#5B675F] dark:text-[#B4BEB7]">
            Aucune demande de retrait enregistrée dans le grand livre.
          </p>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {withdrawals.map((w) => {
              const needsReview =
                w.status === 'En attente validation admin' ||
                w.status === 'À vérifier' ||
                w.status === 'Information demandée';
              return (
                <div
                  key={w.id}
                  className="p-3.5 rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/35 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#113B2B] dark:text-[#D4A537]">
                        {w.id}
                      </span>{' '}
                      · <strong>{w.partnerName}</strong> ({w.partnerEmail || w.partnerId})
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#113B2B]/10 dark:bg-white/10 font-bold">
                      {w.status}
                    </span>
                  </div>
                  <div className="text-[#4F5B53] dark:text-[#B4BEB7]">
                    Demandé : <strong>{w.requestedUsd.toFixed(2)} $</strong> · Frais transfert :{' '}
                    {w.payoutFeeUsd.toFixed(2)} $ · Net : <strong>{w.netPayoutUsd.toFixed(2)} $</strong>{' '}
                    · {w.providerName} ({w.maskedDestination})
                  </div>
                  {w.fraudSignals?.length > 0 && (
                    <div className="text-amber-700 dark:text-amber-300 font-semibold">
                      Signaux détectés : {w.fraudSignals.join(', ')}
                    </div>
                  )}
                  {needsReview && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={reviewNotes[w.id] || ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [w.id]: e.target.value }))
                        }
                        placeholder="Note ou motif (obligatoire si refus)..."
                        className="flex-1 min-w-[180px] h-8 px-2.5 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-white dark:bg-[#0D1914] text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleWithdrawalDecision(w.id, 'approve')}
                        className="px-3 py-1.5 rounded-full bg-[#113B2B] text-white font-semibold cursor-pointer"
                      >
                        Approuver &amp; Payer
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleWithdrawalDecision(w.id, 'mark_verified_paid')}
                        className="px-3 py-1.5 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
                      >
                        Marquer payé (vérifié)
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleWithdrawalDecision(w.id, 'request_info')}
                        className="px-3 py-1.5 rounded-full border border-amber-500 text-amber-700 dark:text-amber-300 font-semibold cursor-pointer"
                      >
                        Demander info
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleWithdrawalDecision(w.id, 'reject')}
                        className="px-3 py-1.5 rounded-full border border-red-500 text-red-700 dark:text-red-300 font-semibold cursor-pointer"
                      >
                        Refuser
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pending Ledger Early Release */}
      <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-3 text-xs">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <Unlock className="w-4 h-4 text-[#D4A537]" />
          <span>Ventes en période de retenue (libération anticipée) ({pendingReleases.length})</span>
        </h3>
        {pendingReleases.length === 0 ? (
          <p className="text-[#5B675F] dark:text-[#B4BEB7]">
            Aucune vente en attente de maturation pour le moment.
          </p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {pendingReleases.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold">
                    {entry.orderId} · {entry.itemTitle || entry.branch || 'Article'} · Partenaire :{' '}
                    {entry.partnerEmail || entry.partnerId}
                  </div>
                  <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                    Brut : {entry.grossUsd.toFixed(2)} $ · Net partenaire :{' '}
                    <strong>{entry.partnerDeltaUsd.toFixed(2)} $</strong> · Libération prévue :{' '}
                    {entry.releaseAt ? new Date(entry.releaseAt).toLocaleDateString('fr-FR') : 'N/A'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReleaseEarly(entry.id)}
                  className="px-3.5 py-1.5 rounded-full bg-[#113B2B] text-white font-semibold cursor-pointer"
                >
                  Libérer maintenant
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Hierarchical Commission Rules & Payout Policy Editor */}
      {configDraft && (
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">
                Règles hiérarchiques, Frais PSP réels &amp; Politique de versement
              </h3>
              <p className="text-[#5B675F] dark:text-[#B4BEB7]">
                Priorité d’application : Partenaire &gt; Catégorie &gt; Branche (Himara Événement =
                7 %) &gt; Globale. Frais prestataire maintenus à 0 tant que non contractualisés.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveConfig()}
              className="px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
            >
              Enregistrer la configuration finance
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1 block">
              <span className="font-bold">Mode d&apos;exécution des retraits</span>
              <select
                value={configDraft.payoutPolicy.mode}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    payoutPolicy: {
                      ...configDraft.payoutPolicy,
                      mode: e.target.value as 'auto' | 'semi_auto' | 'manual',
                    },
                  })
                }
                className={inputCls}
              >
                <option value="semi_auto">Semi-automatique (seuil auto + revue)</option>
                <option value="auto">Automatique (si compte vérifié &amp; sans alerte)</option>
                <option value="manual">Validation manuelle systématique</option>
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-bold">Retrait minimum ($)</span>
              <input
                type="number"
                step="1"
                value={Math.round(configDraft.payoutPolicy.minWithdrawalCents / 100)}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    payoutPolicy: {
                      ...configDraft.payoutPolicy,
                      minWithdrawalCents: Math.max(100, (Number(e.target.value) || 0) * 100),
                    },
                  })
                }
                className={inputCls}
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-bold">Seuil auto-versement ($)</span>
              <input
                type="number"
                step="1"
                value={Math.round(configDraft.payoutPolicy.autoThresholdCents / 100)}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    payoutPolicy: {
                      ...configDraft.payoutPolicy,
                      autoThresholdCents: Math.max(0, (Number(e.target.value) || 0) * 100),
                    },
                  })
                }
                className={inputCls}
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-bold">Délai suppression compte RGPD (h)</span>
              <input
                type="number"
                step="1"
                value={configDraft.payoutPolicy.accountDeleteDelayHours}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    payoutPolicy: {
                      ...configDraft.payoutPolicy,
                      accountDeleteDelayHours: Math.max(1, Number(e.target.value) || 48),
                    },
                  })
                }
                className={inputCls}
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-bold">Retenue Événement (jours)</span>
              <input
                type="number"
                min={0}
                value={configDraft.payoutPolicy.holdDaysByBranch?.evenement ?? 2}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    payoutPolicy: {
                      ...configDraft.payoutPolicy,
                      holdDaysByBranch: {
                        ...configDraft.payoutPolicy.holdDaysByBranch,
                        evenement: Math.max(0, Number(e.target.value) || 0),
                      },
                    },
                  })
                }
                className={inputCls}
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-bold">Retenue App&apos;s (jours)</span>
              <input
                type="number"
                min={0}
                value={configDraft.payoutPolicy.holdDaysByBranch?.app ?? 7}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    payoutPolicy: {
                      ...configDraft.payoutPolicy,
                      holdDaysByBranch: {
                        ...configDraft.payoutPolicy.holdDaysByBranch,
                        app: Math.max(0, Number(e.target.value) || 0),
                      },
                    },
                  })
                }
                className={inputCls}
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-bold">Retenue Kiosque (jours)</span>
              <input
                type="number"
                min={0}
                value={configDraft.payoutPolicy.holdDaysByBranch?.kiosque ?? 7}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    payoutPolicy: {
                      ...configDraft.payoutPolicy,
                      holdDaysByBranch: {
                        ...configDraft.payoutPolicy.holdDaysByBranch,
                        kiosque: Math.max(0, Number(e.target.value) || 0),
                      },
                    },
                  })
                }
                className={inputCls}
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-bold">Frais transfert PSP (%) (0 par défaut)</span>
              <input
                type="number"
                step="0.1"
                min={0}
                value={Number((configDraft.providerFees.payoutPercentBps / 100).toFixed(2))}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    providerFees: {
                      ...configDraft.providerFees,
                      payoutPercentBps: Math.max(0, Math.round((Number(e.target.value) || 0) * 100)),
                    },
                  })
                }
                className={inputCls}
              />
            </label>
          </div>

          {/* Rules List */}
          <div className="space-y-2">
            <div className="font-bold">Règles de commission actives ({configDraft.rules.length})</div>
            {configDraft.rules.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 grid grid-cols-1 md:grid-cols-6 gap-2 items-center"
              >
                <div className="md:col-span-2">
                  <div className="font-bold">{r.label}</div>
                  <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                    Portée : <code>{r.scope}</code> ({r.scopeKey})
                  </div>
                </div>
                <label className="flex items-center gap-1.5">
                  <span>Taux (%) :</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={80}
                    value={Number((r.percentBps / 100).toFixed(2))}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        rules: configDraft.rules.map((x) =>
                          x.id === r.id
                            ? {
                                ...x,
                                percentBps: Math.max(0, Math.round((Number(e.target.value) || 0) * 100)),
                              }
                            : x
                        ),
                      })
                    }
                    className="w-20 h-8 px-2 rounded border bg-white dark:bg-[#0D1914] font-mono"
                  />
                </label>
                <select
                  value={r.feeBearer}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      rules: configDraft.rules.map((x) =>
                        x.id === r.id
                          ? { ...x, feeBearer: e.target.value as 'site' | 'partner' | 'split' }
                          : x
                      ),
                    })
                  }
                  className="h-8 px-2 rounded border bg-white dark:bg-[#0D1914]"
                >
                  <option value="site">Frais PSP : Site</option>
                  <option value="partner">Frais PSP : Partenaire</option>
                  <option value="split">Frais PSP : 50/50</option>
                </select>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={r.active}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        rules: configDraft.rules.map((x) =>
                          x.id === r.id ? { ...x, active: e.target.checked } : x
                        ),
                      })
                    }
                    className="w-4 h-4 accent-[#113B2B]"
                  />
                  <span>{r.active ? 'Active' : 'Inactive'}</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setConfigDraft({
                      ...configDraft,
                      rules: configDraft.rules.filter((x) => x.id !== r.id),
                    })
                  }
                  className="text-red-700 dark:text-red-400 font-semibold text-right cursor-pointer"
                >
                  Retirer
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddRule}
            className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2 border-t border-[#17231D]/10 dark:border-white/10"
          >
            <select
              value={newRuleScope}
              onChange={(e) => setNewRuleScope(e.target.value as CommissionRuleSpec['scope'])}
              className={inputCls}
            >
              <option value="branch">Branche</option>
              <option value="category">Catégorie</option>
              <option value="partner">Partenaire (e-mail/ID)</option>
              <option value="global">Globale</option>
            </select>
            <input
              type="text"
              value={newRuleKey}
              onChange={(e) => setNewRuleKey(e.target.value)}
              placeholder="Clé (evenement, app, email...)"
              className={inputCls}
            />
            <input
              type="text"
              value={newRuleLabel}
              onChange={(e) => setNewRuleLabel(e.target.value)}
              placeholder="Libellé règle"
              className={inputCls}
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.5"
                value={newRulePercent}
                onChange={(e) => setNewRulePercent(e.target.value)}
                placeholder="%"
                className={inputCls}
              />
              <select
                value={newRuleBearer}
                onChange={(e) => setNewRuleBearer(e.target.value as 'site' | 'partner' | 'split')}
                className={inputCls}
              >
                <option value="site">Site</option>
                <option value="partner">Partenaire</option>
                <option value="split">50/50</option>
              </select>
            </div>
            <button
              type="submit"
              className="h-9 px-3 rounded-lg bg-[#113B2B] text-white font-bold cursor-pointer"
            >
              + Ajouter règle
            </button>
          </form>
        </div>
      )}

      {/* Reconciliation & Fraud Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#D4A537]" />
              <span>Réconciliation comptable ({reconRuns.length})</span>
            </h3>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRunReconciliation()}
              className="px-3.5 py-1.5 rounded-full bg-[#113B2B] text-white font-semibold cursor-pointer"
            >
              Lancer maintenant
            </button>
          </div>
          {reconRuns.length === 0 ? (
            <p className="text-[#5B675F] dark:text-[#B4BEB7]">
              Aucune réconciliation exécutée pour l&apos;instant.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {reconRuns.slice(0, 6).map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 space-y-0.5"
                >
                  <div className="font-bold flex justify-between">
                    <span>{new Date(r.runAt).toLocaleString('fr-FR')}</span>
                    <span className="font-mono text-[#113B2B] dark:text-[#D4A537]">
                      Écart : {(r.totals.equationDeltaCents / 100).toFixed(2)} $
                    </span>
                  </div>
                  <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                    {r.ordersChecked} commandes · Brut : {(r.totals.grossCents / 100).toFixed(2)} $ ·
                    Manquantes : {r.paidOrdersMissingLedger.length} · Divergences :{' '}
                    {r.discrepancies.length}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#D4A537]" />
            <span>Signaux anti-fraude automatiques ({fraudAlerts.length})</span>
          </h3>
          {fraudAlerts.length === 0 ? (
            <p className="text-[#5B675F] dark:text-[#B4BEB7]">
              Aucun signal suspect détecté sur les partenaires ou retraits.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {fraudAlerts.slice(0, 15).map((fa) => (
                <div
                  key={fa.id}
                  className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 space-y-0.5"
                >
                  <div className="font-bold">
                    [{fa.severity.toUpperCase()}] {fa.signalCode}
                  </div>
                  <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                    {fa.partnerEmail || fa.partnerId} · {fa.details}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Test Environment Simulator (only shown when APP_ENV === 'test') */}
      {appEnv === 'test' && (
        <form
          onSubmit={(e) => void handleSimulateTestSale(e)}
          className="rounded-xl border border-[#D4A537] bg-[#0B1024] text-white p-5 space-y-3 text-xs"
        >
          <div className="font-bold text-sm text-[#D4A537] flex items-center gap-2">
            <FlaskConical className="w-4 h-4" />
            <span>Simulateur de vente (APP_ENV=test actif uniquement)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select
              value={simBranch}
              onChange={(e) => setSimBranch(e.target.value)}
              className="h-9 px-3 rounded-lg bg-[#141A33] border border-white/20 text-white"
            >
              <option value="evenement">Himara Événement (7 %)</option>
              <option value="app">Himara App&apos;s (15 %)</option>
              <option value="kiosque">Himara Kiosque (15 %)</option>
            </select>
            <input
              type="number"
              min={1}
              value={simPriceUsd}
              onChange={(e) => setSimPriceUsd(e.target.value)}
              placeholder="Montant ($)"
              className="h-9 px-3 rounded-lg bg-[#141A33] border border-white/20 text-white"
            />
            <input
              type="email"
              value={simPartnerEmail}
              onChange={(e) => setSimPartnerEmail(e.target.value)}
              placeholder="E-mail partenaire"
              className="h-9 px-3 rounded-lg bg-[#141A33] border border-white/20 text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-4 rounded-lg bg-[#D4A537] text-[#070914] font-bold cursor-pointer"
            >
              Simuler une vente de test
            </button>
          </div>
          {simResult && (
            <div className="rounded-lg bg-emerald-500/20 border border-emerald-400/50 p-2.5 text-emerald-100">
              {simResult}
            </div>
          )}
        </form>
      )}
    </div>
  );
}

interface AdminHealthOpsTabProps {
  adminSessionToken: string;
  notify: (msg: string) => void;
}

export function AdminHealthOpsTab({ adminSessionToken, notify }: AdminHealthOpsTabProps) {
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState<{
    uptimeSec?: number;
    appEnv?: string;
    database?: { engine?: string; connected?: boolean; configured?: boolean };
    memoryMb?: number;
    unresolvedErrorGroups?: number;
    totalErrorOccurrences?: number;
    withdrawalsToVerify?: number;
    publicStatusBannerEnabled?: boolean;
    publicStatusBannerText?: string;
  } | null>(null);
  const [errors, setErrors] = useState<
    {
      signature: string;
      source: string;
      name: string;
      message: string;
      routePath: string;
      occurrences: number;
      lastSeenAt: string;
      resolved: boolean;
    }[]
  >([]);
  const [feedbacks, setFeedbacks] = useState<
    {
      id: string;
      rating: number;
      category: string;
      message: string;
      routePath?: string;
      actorEmail?: string;
      createdAt: string;
    }[]
  >([]);

  const authHeaders = () => ({
    Authorization: `Bearer ${adminSessionToken}`,
  });

  const loadAll = async () => {
    if (!adminSessionToken) return;
    setBusy(true);
    try {
      const [hRes, eRes, fRes] = await Promise.all([
        safeFetchJson<NonNullable<typeof health>>('/api/admin/health-report', { headers: authHeaders() }, 0),
        safeFetchJson<{ groups?: typeof errors }>('/api/admin/errors', { headers: authHeaders() }, 0),
        safeFetchJson<{ items?: typeof feedbacks }>('/api/admin/feedback', { headers: authHeaders() }, 0),
      ]);
      if (hRes.ok && hRes.data) setHealth(hRes.data);
      if (eRes.ok && Array.isArray(eRes.data?.groups)) setErrors(eRes.data.groups);
      if (fRes.ok && Array.isArray(fRes.data?.items)) setFeedbacks(fRes.data.items);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [adminSessionToken]);

  const handleResolveError = async (signature: string) => {
    const res = await safeFetchJson<{ ok?: boolean; groups?: typeof errors }>(
      '/api/admin/errors/resolve',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ signature }),
      },
      0
    );
    if (res.ok) {
      if (Array.isArray(res.data?.groups)) setErrors(res.data.groups);
      else await loadAll();
      notify('Groupe d’erreur marqué résolu.');
    }
  };

  const unresolved = errors.filter((g) => !g.resolved);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#D4A537]" />
            <span>Santé Plateforme, Erreurs Groupées &amp; Avis Utilisateurs</span>
          </h2>
          <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
            Métriques réelles du serveur, capture des erreurs client/serveur groupées et retours
            envoyés depuis le bouton d&apos;avis.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D4A537]/60 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Disponibilité serveur</div>
          <div className="text-2xl font-display font-bold mt-1">
            {health?.uptimeSec !== undefined ? `${Math.floor(health.uptimeSec / 60)} min` : '—'}
          </div>
        </div>
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Mémoire RSS</div>
          <div className="text-2xl font-display font-bold mt-1">
            {health?.memoryMb !== undefined ? `${health.memoryMb} Mo` : '—'}
          </div>
        </div>
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Groupes d&apos;erreurs ouverts</div>
          <div className="text-2xl font-display font-bold mt-1">{unresolved.length}</div>
        </div>
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4">
          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Avis reçus</div>
          <div className="text-2xl font-display font-bold mt-1">{feedbacks.length}</div>
        </div>
      </div>

      {/* Error Groups */}
      <div className="rounded-xl himara-panel-motion border border-[#D4A537]/45 p-5 space-y-3 text-xs">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#D4A537]" />
          <span>Erreurs capturées ({errors.length})</span>
        </h3>
        {errors.length === 0 ? (
          <p className="text-[#5B675F] dark:text-[#B4BEB7] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Aucune erreur applicative enregistrée.</span>
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {errors.map((g) => (
              <div
                key={g.signature}
                className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold truncate">
                    [{g.source}] {g.name} · {g.message}
                  </div>
                  <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                    Route : <code>{g.routePath}</code> · {g.occurrences}x · Dernière :{' '}
                    {new Date(g.lastSeenAt).toLocaleString('fr-FR')} ·{' '}
                    <strong>{g.resolved ? 'Résolu' : 'Ouvert'}</strong>
                  </div>
                </div>
                {!g.resolved && (
                  <button
                    type="button"
                    onClick={() => void handleResolveError(g.signature)}
                    className="px-3 py-1.5 rounded-full bg-[#113B2B] text-white font-semibold cursor-pointer shrink-0"
                  >
                    Marquer résolu
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Feedback Inbox */}
      <div className="rounded-xl himara-panel-motion border border-[#D4A537]/45 p-5 space-y-3 text-xs">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#D4A537]" />
          <span>Boîte des avis &amp; suggestions utilisateurs ({feedbacks.length})</span>
        </h3>
        {feedbacks.length === 0 ? (
          <p className="text-[#5B675F] dark:text-[#B4BEB7]">Aucun avis utilisateur reçu.</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {feedbacks.map((fb) => (
              <div
                key={fb.id}
                className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span>
                    {'★'.repeat(Math.max(1, Math.min(5, fb.rating)))} · {fb.category}{' '}
                    {fb.actorEmail ? `(${fb.actorEmail})` : ''}
                  </span>
                  <span className="font-mono text-[10px] opacity-75">
                    {new Date(fb.createdAt).toLocaleString('fr-FR')}
                  </span>
                </div>
                <p className="text-[#4F5B53] dark:text-[#DCE3DC]">{fb.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
