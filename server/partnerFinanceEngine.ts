import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { ProductionContext } from './productionMiddleware.ts';
import { getAppEnv, getSiteName, sendTransactionalEmail } from './productionMiddleware.ts';

// ============================================================================
// 1. TYPES & CONFIGURATION FINANCIÈRE PARTENAIRE (CENTIMES ENTIERS)
// ============================================================================

export type FeeBearer = 'site' | 'partner' | 'split';
export type PayoutExecutionMode = 'auto' | 'semi_auto' | 'manual';
export type CommissionRuleScope = 'global' | 'branch' | 'category' | 'partner';

export interface CommissionRuleSpec {
  id: string;
  scope: CommissionRuleScope;
  /** Ex: 'global', 'evenement', 'app', 'kiosque', ou ID/email partenaire */
  scopeKey: string;
  label: string;
  percentBps: number; // 700 = 7.00%, 1500 = 15.00%, 2500 = 25.00%
  fixedCents: number;
  minCommissionCents: number;
  maxCommissionCents: number; // 0 = pas de plafond
  promoZeroStart?: string; // ISO date
  promoZeroEnd?: string; // ISO date
  feeBearer: FeeBearer;
  active: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface ProviderFeeConfig {
  /** Frais prestataire paiement contractualisés en points de base (ex: 0 si non configuré, 290 = 2.90%) */
  providerPercentBps: number;
  providerFixedCents: number;
  payoutPercentBps: number;
  payoutFixedCents: number;
}

export interface PayoutPolicyConfig {
  mode: PayoutExecutionMode;
  autoThresholdCents: number;
  minWithdrawalCents: number;
  maxWithdrawalCents: number; // 0 = pas de plafond fixe
  dailyLimitCents: number; // 0 = pas de plafond
  monthlyLimitCents: number; // 0 = pas de plafond
  maxDailyCount: number;
  payoutChangeCooldownHours: number;
  newPartnerAgeDays: number;
  newPartnerMaxWithdrawalCents: number; // 0 = désactivé
  defaultHoldDays: number;
  holdDaysByBranch: Record<string, number>;
  accountDeleteDelayHours: number;
  requireEmailCodeForPayoutAccount: boolean;
}

export interface PartnerFinanceConfig {
  defaultFeeBearer: FeeBearer;
  providerFees: ProviderFeeConfig;
  payoutPolicy: PayoutPolicyConfig;
  rules: CommissionRuleSpec[];
  updatedAt: string;
  updatedBy: string;
}

export interface CommissionAuditItem {
  id: string;
  timestamp: string;
  actor: string;
  scope: string;
  scopeKey: string;
  beforeValue: unknown;
  afterValue: unknown;
  note: string;
}

export interface SplitComputationInput {
  grossCents: number;
  partnerId: string;
  partnerEmail?: string;
  branch?: string;
  category?: string;
  itemCommissionRatePercent?: number;
  atIso?: string;
}

export interface SplitComputationResult {
  grossCents: number;
  siteFeeCents: number;
  providerFeeCents: number;
  partnerCents: number;
  appliedRuleId: string;
  appliedRuleLabel: string;
  appliedRuleScope: CommissionRuleScope;
  effectivePercent: number;
  feeBearer: FeeBearer;
  promoZeroApplied: boolean;
  checksumOk: boolean;
}

export interface PayoutAccountRecord {
  id: string;
  partnerId: string;
  partnerEmail?: string;
  providerType: 'mobile_money' | 'bank' | 'paypal' | 'stripe_connect';
  providerName: string;
  maskedDestination: string;
  encryptedDestination: string;
  beneficiaryName: string;
  country?: string;
  currency: string;
  verified: boolean;
  verifiedAt?: string;
  verificationCodeHash?: string;
  verificationExpiresAt?: number;
  isDefault: boolean;
  cooldownUntil?: string;
  createdAt: string;
  updatedAt: string;
}

export type LedgerEntryType =
  | 'PENDING_SALE'
  | 'RELEASE_SALE'
  | 'ADMIN_EARLY_RELEASE'
  | 'WITHDRAWAL_RESERVE'
  | 'WITHDRAWAL_PAID'
  | 'WITHDRAWAL_RELEASE'
  | 'REVERSAL_REFUND'
  | 'CHARGEBACK_DEBT';

export interface LedgerEntryRecord {
  id: string;
  seq: number;
  createdAt: string;
  orderId: string;
  idempotencyKey?: string;
  partnerId: string;
  partnerEmail?: string;
  itemId?: string;
  itemTitle?: string;
  branch?: string;
  entryType: LedgerEntryType;
  grossCents: number;
  siteFeeCents: number;
  providerFeeCents: number;
  /** Montant en centimes crédité (+) ou débité (-) sur le solde partenaire */
  partnerDeltaCents: number;
  ruleSnapshot: SplitComputationResult;
  releaseAt?: string;
  released: boolean;
  releasedAt?: string;
  discrepancyFlag?: boolean;
  discrepancyNote?: string;
  actor: string;
  note?: string;
}

export type PartnerWithdrawalStatus =
  | 'En attente validation admin'
  | 'En cours'
  | 'Payé'
  | 'Refusé'
  | 'À vérifier'
  | 'Information demandée';

export interface PartnerWithdrawalRecord {
  id: string;
  idempotencyKey?: string;
  partnerId: string;
  partnerName: string;
  partnerEmail?: string;
  payoutAccountId: string;
  providerName: string;
  maskedDestination: string;
  requestedCents: number;
  payoutFeeCents: number;
  netPayoutCents: number;
  modeUsed: PayoutExecutionMode;
  status: PartnerWithdrawalStatus;
  pspTransferRef?: string;
  pspRawStatus?: string;
  adminNote?: string;
  requestedInfoNote?: string;
  fraudSignals: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FraudAlertRecord {
  id: string;
  timestamp: string;
  partnerId: string;
  partnerEmail?: string;
  signalCode:
    | 'WITHDRAWAL_RIGHT_AFTER_PAYOUT_CHANGE'
    | 'SHARED_PAYOUT_ACCOUNT'
    | 'SELF_PURCHASE'
    | 'REFUND_SPIKE'
    | 'BURST_WITHDRAWALS';
  severity: 'info' | 'warning' | 'critical';
  details: string;
  relatedId?: string;
  resolved?: boolean;
}

export interface ReconciliationRunRecord {
  id: string;
  runAt: string;
  actor: string;
  ordersChecked: number;
  paidOrdersMissingLedger: string[];
  discrepancies: Array<{
    orderId: string;
    orderGrossCents: number;
    ledgerGrossCents: number;
    reason: string;
  }>;
  totals: {
    grossCents: number;
    siteFeeCents: number;
    providerFeeCents: number;
    partnerGrossEarnedCents: number;
    partnerRefundsDebitCents: number;
    partnerPendingCents: number;
    partnerAvailableCents: number;
    partnerWithdrawnPaidCents: number;
    partnerReservedCents: number;
    partnerNegativeDebtCents: number;
    equationDeltaCents: number;
  };
}

export interface PublicSiteRecord {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  templateId: string;
  category: string;
  ownerName: string;
  ownerEmail?: string;
  ownerAccountId?: string;
  primaryColor: string;
  accentColor: string;
  heroImageUrl?: string;
  aboutText: string;
  servicesList: string[];
  ctaLabel: string;
  ctaUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  whatsapp?: string;
  customDomainNote?: string;
  status: 'Publié' | 'Suspendu';
  createdAt: string;
  updatedAt: string;
}

export interface UserSessionRecord {
  sessionId: string;
  accountId: string;
  userAgent: string;
  ipPrefix: string;
  createdAt: string;
  lastSeenAt: string;
  revokedAt?: string;
}

export interface GroupedErrorRecord {
  signature: string;
  source: 'client' | 'server';
  name: string;
  message: string;
  routePath: string;
  statusCode?: number;
  occurrences: number;
  firstSeenAt: string;
  lastSeenAt: string;
  sampleStack?: string;
  resolved: boolean;
}

export interface UserFeedbackRecord {
  id: string;
  rating: number;
  category: string;
  message: string;
  routePath?: string;
  actorEmail?: string;
  createdAt: string;
}

export interface ServerClientAppreciationRecord {
  id: string;
  branch?: string;
  itemId?: string;
  itemTitle?: string;
  authorName: string;
  authorCity?: string;
  rating: number;
  appreciationTag: string;
  comment: string;
  verifiedPurchase: boolean;
  helpfulCount: number;
  moderatedStatus: 'Publié' | 'Masqué';
  adminReply?: string;
  adminReplyAt?: string;
  adminReplyAuthor?: string;
  createdAt: string;
}

// ============================================================================
// 2. STOCKAGE SÉCURISÉ & HELPERS EN CENTIMES
// ============================================================================

export function toCents(amountUsd: number): number {
  if (!Number.isFinite(amountUsd)) return 0;
  return Math.round(amountUsd * 100);
}

export function fromCents(cents: number): number {
  return Number((Math.round(cents) / 100).toFixed(2));
}

function resolveFile(ctx: ProductionContext, filename: string): string {
  const target = path.resolve(ctx.dataDir, filename);
  if (!target.startsWith(ctx.dataDir + path.sep)) {
    throw new Error('Chemin financier hors périmètre.');
  }
  return target;
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(ctx: ProductionContext, filename: string, data: unknown): void {
  const filePath = resolveFile(ctx, filename);
  ctx.writeManagedFile(filePath, JSON.stringify(data, null, 2), filename, 0o600);
}

function deriveEncryptionKey(ctx: ProductionContext): Buffer {
  return crypto.createHash('sha256').update(ctx.getOrderHmacSecret()).digest();
}

export function encryptSensitiveString(ctx: ProductionContext, plain: string): string {
  const key = deriveEncryptionKey(ctx);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}.${tag.toString('hex')}.${enc.toString('hex')}`;
}

export function decryptSensitiveString(ctx: ProductionContext, token: string): string {
  try {
    const [ivHex, tagHex, dataHex] = String(token || '').split('.');
    if (!ivHex || !tagHex || !dataHex) return '';
    const key = deriveEncryptionKey(ctx);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return dec.toString('utf8');
  } catch {
    return '';
  }
}

export function maskDestinationValue(raw: string): string {
  const s = raw.trim();
  if (s.length <= 4) return '****';
  if (s.includes('@')) {
    const [user, dom] = s.split('@');
    const prefix = user.slice(0, Math.min(2, user.length));
    return `${prefix}***@${dom}`;
  }
  const head = s.slice(0, Math.min(5, Math.max(2, Math.floor(s.length / 4))));
  const tail = s.slice(-2);
  return `${head} *** ** ${tail}`;
}

// ============================================================================
// 3. CONFIGURATION FINANCIÈRE & RÈGLES HIÉRARCHIQUES DE COMMISSION
// ============================================================================

export function buildDefaultPartnerFinanceConfig(): PartnerFinanceConfig {
  const now = new Date().toISOString();
  return {
    defaultFeeBearer: 'site',
    providerFees: {
      providerPercentBps: 0,
      providerFixedCents: 0,
      payoutPercentBps: 0,
      payoutFixedCents: 0,
    },
    payoutPolicy: {
      mode: 'semi_auto',
      autoThresholdCents: 0,
      minWithdrawalCents: 500, // 5 USD aligné avec le minimum déjà en place sur /api/seller/withdrawals
      maxWithdrawalCents: 0,
      dailyLimitCents: 0,
      monthlyLimitCents: 0,
      maxDailyCount: 5,
      payoutChangeCooldownHours: 24,
      newPartnerAgeDays: 14,
      newPartnerMaxWithdrawalCents: 0,
      defaultHoldDays: 0,
      holdDaysByBranch: {
        app: 0,
        kiosque: 0,
        evenement: 0,
        emplois: 0,
      },
      accountDeleteDelayHours: 48,
      requireEmailCodeForPayoutAccount: true,
    },
    rules: [
      {
        id: 'rule-global-default',
        scope: 'global',
        scopeKey: 'global',
        label: 'Contrat Standard Himara Render (15 %)',
        percentBps: 1500,
        fixedCents: 0,
        minCommissionCents: 0,
        maxCommissionCents: 0,
        feeBearer: 'site',
        active: true,
        updatedAt: now,
        updatedBy: 'Système Himara Render',
      },
      {
        id: 'rule-branch-evenement',
        scope: 'branch',
        scopeKey: 'evenement',
        label: 'Contrat Partenaire Himara Événement (7 %)',
        percentBps: 700,
        fixedCents: 0,
        minCommissionCents: 0,
        maxCommissionCents: 0,
        feeBearer: 'site',
        active: true,
        updatedAt: now,
        updatedBy: 'Système Himara Render',
      },
      {
        id: 'rule-branch-app',
        scope: 'branch',
        scopeKey: 'app',
        label: "Contrat Standard Himara App's (15 %)",
        percentBps: 1500,
        fixedCents: 0,
        minCommissionCents: 0,
        maxCommissionCents: 0,
        feeBearer: 'site',
        active: true,
        updatedAt: now,
        updatedBy: 'Système Himara Render',
      },
      {
        id: 'rule-branch-kiosque',
        scope: 'branch',
        scopeKey: 'kiosque',
        label: 'Contrat Standard Himara Kiosque (15 %)',
        percentBps: 1500,
        fixedCents: 0,
        minCommissionCents: 0,
        maxCommissionCents: 0,
        feeBearer: 'site',
        active: true,
        updatedAt: now,
        updatedBy: 'Système Himara Render',
      },
    ],
    updatedAt: now,
    updatedBy: 'Système Himara Render',
  };
}

export function readPartnerFinanceConfig(ctx: ProductionContext): PartnerFinanceConfig {
  const def = buildDefaultPartnerFinanceConfig();
  const saved = readJsonSafe<Partial<PartnerFinanceConfig>>(
    resolveFile(ctx, 'himara-partner-finance-config.json'),
    {}
  );
  return {
    defaultFeeBearer: saved.defaultFeeBearer || def.defaultFeeBearer,
    providerFees: { ...def.providerFees, ...(saved.providerFees || {}) },
    payoutPolicy: {
      ...def.payoutPolicy,
      ...(saved.payoutPolicy || {}),
      holdDaysByBranch: {
        ...def.payoutPolicy.holdDaysByBranch,
        ...(saved.payoutPolicy?.holdDaysByBranch || {}),
      },
    },
    rules: Array.isArray(saved.rules) && saved.rules.length > 0 ? saved.rules : def.rules,
    updatedAt: saved.updatedAt || def.updatedAt,
    updatedBy: saved.updatedBy || def.updatedBy,
  };
}

export function writePartnerFinanceConfig(
  ctx: ProductionContext,
  nextConfig: PartnerFinanceConfig,
  actor: string,
  note = 'Mise à jour configuration financière partenaire'
): PartnerFinanceConfig {
  const prev = readPartnerFinanceConfig(ctx);
  const clean: PartnerFinanceConfig = {
    ...nextConfig,
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };
  writeJsonSafe(ctx, 'himara-partner-finance-config.json', clean);
  appendCommissionAudit(ctx, {
    actor,
    scope: 'config',
    scopeKey: 'partner-finance-config',
    beforeValue: prev,
    afterValue: clean,
    note,
  });
  return clean;
}

export function readCommissionAudit(ctx: ProductionContext): CommissionAuditItem[] {
  return readJsonSafe<CommissionAuditItem[]>(resolveFile(ctx, 'himara-commission-audit.json'), []);
}

export function appendCommissionAudit(
  ctx: ProductionContext,
  entry: Omit<CommissionAuditItem, 'id' | 'timestamp'>
): void {
  const list = readCommissionAudit(ctx);
  const item: CommissionAuditItem = {
    id: `CAUD-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  writeJsonSafe(ctx, 'himara-commission-audit.json', [item, ...list].slice(0, 500));
}

function isRulePromoActive(rule: CommissionRuleSpec, atMs: number): boolean {
  if (!rule.promoZeroStart && !rule.promoZeroEnd) return false;
  const startMs = rule.promoZeroStart ? Date.parse(rule.promoZeroStart) : -Infinity;
  const endMs = rule.promoZeroEnd ? Date.parse(rule.promoZeroEnd) : Infinity;
  if (Number.isNaN(startMs) && Number.isNaN(endMs)) return false;
  return atMs >= (Number.isNaN(startMs) ? -Infinity : startMs) &&
    atMs <= (Number.isNaN(endMs) ? Infinity : endMs);
}

/**
 * Résout la règle prioritaire : Partenaire > Catégorie > Branche > Global.
 * Si l'article possède un taux explicite (ex: contrat VVIP 25% choisi par le créateur),
 * on respecte la règle spécifique partenaire/promo si présente, sinon le contrat explicite de l'article
 * sauf pour Événement si aucune règle spécifique n'existe (7%).
 */
export function resolveCommissionRule(
  config: PartnerFinanceConfig,
  input: SplitComputationInput
): CommissionRuleSpec {
  const activeRules = config.rules.filter((r) => r.active !== false);
  const partnerKeys = new Set(
    [input.partnerId, input.partnerEmail].filter(Boolean).map((v) => String(v).trim().toLowerCase())
  );
  const partnerRule = activeRules.find(
    (r) => r.scope === 'partner' && partnerKeys.has(r.scopeKey.trim().toLowerCase())
  );
  if (partnerRule) return partnerRule;

  if (input.category) {
    const catKey = input.category.trim().toLowerCase();
    const catRule = activeRules.find(
      (r) => r.scope === 'category' && r.scopeKey.trim().toLowerCase() === catKey
    );
    if (catRule) return catRule;
  }

  if (input.branch) {
    const brKey = input.branch.trim().toLowerCase();
    const brRule = activeRules.find(
      (r) => r.scope === 'branch' && r.scopeKey.trim().toLowerCase() === brKey
    );
    if (brRule) return brRule;
  }

  const globalRule = activeRules.find((r) => r.scope === 'global');
  if (globalRule) return globalRule;

  return buildDefaultPartnerFinanceConfig().rules[0];
}

/**
 * Calcul pur en centimes entiers garantissant l'invariant :
 * partnerCents + siteFeeCents + providerFeeCents === grossCents
 */
export function computeOrderLineSplit(
  config: PartnerFinanceConfig,
  input: SplitComputationInput
): SplitComputationResult {
  const grossCents = Math.max(0, Math.round(input.grossCents));
  const rule = resolveCommissionRule(config, input);
  const atMs = input.atIso ? Date.parse(input.atIso) || Date.now() : Date.now();
  const promoZeroApplied = isRulePromoActive(rule, atMs);

  // Taux effectif : si promo active = 0 ; si règle partenaire/catégorie = règle ; si article explicitement configuré (ex: VVIP 25%) et différent du défaut global, respecter le contrat choisi
  let effectiveBps = rule.percentBps;
  if (
    rule.scope === 'global' &&
    typeof input.itemCommissionRatePercent === 'number' &&
    Number.isFinite(input.itemCommissionRatePercent) &&
    input.itemCommissionRatePercent >= 0 &&
    input.itemCommissionRatePercent <= 90
  ) {
    effectiveBps = Math.round(input.itemCommissionRatePercent * 100);
  } else if (
    rule.scope === 'branch' &&
    typeof input.itemCommissionRatePercent === 'number' &&
    Number.isFinite(input.itemCommissionRatePercent) &&
    input.itemCommissionRatePercent === 25
  ) {
    // Contrat VIP optionnel si explicitement sélectionné sur la fiche
    effectiveBps = 2500;
  }

  if (grossCents === 0) {
    return {
      grossCents: 0,
      siteFeeCents: 0,
      providerFeeCents: 0,
      partnerCents: 0,
      appliedRuleId: rule.id,
      appliedRuleLabel: rule.label,
      appliedRuleScope: rule.scope,
      effectivePercent: promoZeroApplied ? 0 : effectiveBps / 100,
      feeBearer: rule.feeBearer || config.defaultFeeBearer,
      promoZeroApplied,
      checksumOk: true,
    };
  }

  // Frais prestataire (0 par défaut tant que l'admin n'a pas saisi le barème réel du PSP)
  const rawProviderFee =
    Math.round((grossCents * Math.max(0, config.providerFees.providerPercentBps)) / 10000) +
    Math.max(0, Math.round(config.providerFees.providerFixedCents));
  const providerFeeCents = Math.min(grossCents, Math.max(0, rawProviderFee));

  // Commission brute du site avant répartition des frais PSP
  let siteCommissionCents = 0;
  if (!promoZeroApplied) {
    siteCommissionCents =
      Math.round((grossCents * Math.max(0, effectiveBps)) / 10000) +
      Math.max(0, Math.round(rule.fixedCents));
    if (rule.minCommissionCents > 0) {
      siteCommissionCents = Math.max(siteCommissionCents, rule.minCommissionCents);
    }
    if (rule.maxCommissionCents > 0) {
      siteCommissionCents = Math.min(siteCommissionCents, rule.maxCommissionCents);
    }
  }
  siteCommissionCents = Math.min(grossCents, Math.max(0, siteCommissionCents));

  const feeBearer = rule.feeBearer || config.defaultFeeBearer || 'site';
  let siteFeeCents = siteCommissionCents;
  let partnerCents = grossCents - siteCommissionCents;

  if (providerFeeCents > 0) {
    if (feeBearer === 'site') {
      // Le site absorbe les frais PSP depuis sa commission (sauf si frais PSP > commission site)
      if (siteFeeCents >= providerFeeCents) {
        siteFeeCents = siteFeeCents - providerFeeCents;
      } else {
        const spillover = providerFeeCents - siteFeeCents;
        siteFeeCents = 0;
        partnerCents = Math.max(0, partnerCents - spillover);
      }
    } else if (feeBearer === 'partner') {
      if (partnerCents >= providerFeeCents) {
        partnerCents = partnerCents - providerFeeCents;
      } else {
        const spillover = providerFeeCents - partnerCents;
        partnerCents = 0;
        siteFeeCents = Math.max(0, siteFeeCents - spillover);
      }
    } else {
      // split 50/50
      const halfSite = Math.floor(providerFeeCents / 2);
      const halfPartner = providerFeeCents - halfSite;
      const takeSite = Math.min(siteFeeCents, halfSite);
      siteFeeCents -= takeSite;
      const remainingFee = providerFeeCents - takeSite;
      const takePartner = Math.min(partnerCents, Math.max(halfPartner, remainingFee));
      partnerCents -= takePartner;
      const leftover = providerFeeCents - (takeSite + takePartner);
      if (leftover > 0) {
        const extraSite = Math.min(siteFeeCents, leftover);
        siteFeeCents -= extraSite;
        partnerCents = Math.max(0, partnerCents - (leftover - extraSite));
      }
    }
  }

  // Réconciliation stricte au centime près
  const sum = partnerCents + siteFeeCents + providerFeeCents;
  if (sum !== grossCents) {
    partnerCents += grossCents - sum;
  }

  return {
    grossCents,
    siteFeeCents,
    providerFeeCents,
    partnerCents,
    appliedRuleId: rule.id,
    appliedRuleLabel: rule.label,
    appliedRuleScope: rule.scope,
    effectivePercent: promoZeroApplied ? 0 : Number((effectiveBps / 100).toFixed(2)),
    feeBearer,
    promoZeroApplied,
    checksumOk: partnerCents + siteFeeCents + providerFeeCents === grossCents,
  };
}

// ============================================================================
// 4. GRAND LIVRE DOUBLE ENTRÉE & SOLDES PARTENAIRE
// ============================================================================

export function readPartnerLedger(ctx: ProductionContext): LedgerEntryRecord[] {
  return readJsonSafe<LedgerEntryRecord[]>(resolveFile(ctx, 'himara-partner-ledger.json'), []);
}

export function writePartnerLedger(ctx: ProductionContext, entries: LedgerEntryRecord[]): void {
  writeJsonSafe(ctx, 'himara-partner-ledger.json', entries);
}

export interface PartnerBalances {
  pendingCents: number;
  availableCents: number;
  reservedWithdrawalCents: number;
  withdrawnPaidCents: number;
  negativeDebtCents: number;
  lifetimeGrossCents: number;
  lifetimeSiteFeeCents: number;
  lifetimeProviderFeeCents: number;
  lifetimeNetPartnerCents: number;
  salesCount: number;
}

/**
 * Fait mûrir automatiquement toute écriture PENDING_SALE dont releaseAt <= maintenant.
 * Crée une écriture immuable RELEASE_SALE sans jamais modifier ou supprimer les montants historiques.
 */
export function processMaturedLedgerEntries(ctx: ProductionContext): number {
  const entries = readPartnerLedger(ctx);
  const nowMs = Date.now();
  const alreadyReleasedIds = new Set(
    entries.filter((e) => e.entryType === 'RELEASE_SALE' || e.entryType === 'ADMIN_EARLY_RELEASE').map((e) => e.idempotencyKey)
  );
  let created = 0;
  let nextSeq = entries.reduce((m, e) => Math.max(m, e.seq || 0), 0) + 1;
  const additions: LedgerEntryRecord[] = [];

  for (const e of entries) {
    if (e.entryType !== 'PENDING_SALE') continue;
    const releaseKey = `release:${e.id}`;
    if (e.released || alreadyReleasedIds.has(releaseKey)) continue;
    const relMs = e.releaseAt ? Date.parse(e.releaseAt) : 0;
    if (!Number.isNaN(relMs) && relMs <= nowMs) {
      e.released = true;
      e.releasedAt = new Date(nowMs).toISOString();
      additions.push({
        id: `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        seq: nextSeq++,
        createdAt: e.releasedAt,
        orderId: e.orderId,
        idempotencyKey: releaseKey,
        partnerId: e.partnerId,
        partnerEmail: e.partnerEmail,
        itemId: e.itemId,
        itemTitle: e.itemTitle,
        branch: e.branch,
        entryType: 'RELEASE_SALE',
        grossCents: 0,
        siteFeeCents: 0,
        providerFeeCents: 0,
        partnerDeltaCents: e.partnerDeltaCents,
        ruleSnapshot: e.ruleSnapshot,
        released: true,
        releasedAt: e.releasedAt,
        actor: 'Automate Libération',
        note: `Libération automatique après délai (${e.orderId})`,
      });
      created++;
    }
  }

  if (created > 0) {
    writePartnerLedger(ctx, [...additions, ...entries]);
  }
  return created;
}

export function computePartnerBalances(
  entries: LedgerEntryRecord[],
  partnerKeys: string[]
): PartnerBalances {
  const keySet = new Set(partnerKeys.filter(Boolean).map((k) => k.trim().toLowerCase()));
  const mine = entries.filter(
    (e) =>
      keySet.has(String(e.partnerId || '').trim().toLowerCase()) ||
      (e.partnerEmail && keySet.has(e.partnerEmail.trim().toLowerCase()))
  );

  let pendingCents = 0;
  let releasedCreditCents = 0;
  let totalReserveCents = 0;
  let totalReserveReleasedCents = 0;
  let withdrawnPaidCents = 0;
  let reversalDebitCents = 0;
  let lifetimeGrossCents = 0;
  let lifetimeSiteFeeCents = 0;
  let lifetimeProviderFeeCents = 0;
  let salesCount = 0;

  // Ensemble des PENDING_SALE déjà libérés par RELEASE_SALE ou ADMIN_EARLY_RELEASE
  const releasedSaleKeys = new Set(
    mine
      .filter((e) => e.entryType === 'RELEASE_SALE' || e.entryType === 'ADMIN_EARLY_RELEASE')
      .map((e) => e.idempotencyKey)
  );

  for (const e of mine) {
    if (e.entryType === 'PENDING_SALE') {
      lifetimeGrossCents += e.grossCents;
      lifetimeSiteFeeCents += e.siteFeeCents;
      lifetimeProviderFeeCents += e.providerFeeCents;
      salesCount += 1;
      if (!e.released && !releasedSaleKeys.has(`release:${e.id}`)) {
        pendingCents += e.partnerDeltaCents;
      }
    } else if (e.entryType === 'RELEASE_SALE' || e.entryType === 'ADMIN_EARLY_RELEASE') {
      releasedCreditCents += e.partnerDeltaCents;
    } else if (e.entryType === 'WITHDRAWAL_RESERVE') {
      totalReserveCents += Math.abs(e.partnerDeltaCents);
    } else if (e.entryType === 'WITHDRAWAL_RELEASE') {
      totalReserveReleasedCents += Math.abs(e.partnerDeltaCents);
    } else if (e.entryType === 'WITHDRAWAL_PAID') {
      withdrawnPaidCents += Math.abs(e.partnerDeltaCents);
    } else if (e.entryType === 'REVERSAL_REFUND' || e.entryType === 'CHARGEBACK_DEBT') {
      reversalDebitCents += Math.abs(e.partnerDeltaCents);
    }
  }

  const reservedWithdrawalCents = Math.max(
    0,
    totalReserveCents - withdrawnPaidCents - totalReserveReleasedCents
  );

  const netAvailableRaw =
    releasedCreditCents - reservedWithdrawalCents - withdrawnPaidCents - reversalDebitCents;
  const availableCents = Math.max(0, netAvailableRaw);
  const negativeDebtCents = netAvailableRaw < 0 ? Math.abs(netAvailableRaw) : 0;

  return {
    pendingCents: Math.max(0, pendingCents),
    availableCents,
    reservedWithdrawalCents,
    withdrawnPaidCents,
    negativeDebtCents,
    lifetimeGrossCents,
    lifetimeSiteFeeCents,
    lifetimeProviderFeeCents,
    lifetimeNetPartnerCents: pendingCents + releasedCreditCents - reversalDebitCents,
    salesCount,
  };
}

export interface OrderSplitCandidate {
  id: string;
  date?: string;
  buyerEmail?: string;
  buyerContact?: string;
  totalUsd: number;
  status?: string;
  items: Array<{
    itemId: string;
    title: string;
    branch: string;
    quantity: number;
    priceUsd: number;
  }>;
}

export interface CatalogItemOwnershipLookup {
  id: string;
  category?: string;
  commissionRate?: number;
  ownerAccountId?: string;
  ownerEmail?: string;
  creator?: string;
}

/**
 * Enregistre de façon atomique et idempotente la ventilation d'une commande payée.
 * Ne duplique JAMAIS une écriture si déjà ventilée (clé idempotente `sale:${orderId}:${lineIndex}`).
 */
export function recordOrderSplitIfPaid(
  ctx: ProductionContext,
  order: OrderSplitCandidate,
  catalogItems: CatalogItemOwnershipLookup[],
  actor: string
): { recordedCount: number; discrepancy: boolean } {
  const status = String(order.status || '');
  if (status !== 'Payée & Confirmée' && status !== 'Confirmée (Gratuit)') {
    return { recordedCount: 0, discrepancy: false };
  }

  const config = readPartnerFinanceConfig(ctx);
  const entries = readPartnerLedger(ctx);
  const existingKeys = new Set(entries.map((e) => e.idempotencyKey).filter(Boolean));

  const orderTotalCents = toCents(order.totalUsd);
  const linesGrossCents = order.items.reduce(
    (s, it) => s + Math.max(0, toCents(it.priceUsd) * Math.max(1, Number(it.quantity || 1))),
    0
  );
  const discrepancy = Math.abs(orderTotalCents - linesGrossCents) > 2; // Tolérance 2c arrondi devise

  let nextSeq = entries.reduce((m, e) => Math.max(m, e.seq || 0), 0) + 1;
  const newEntries: LedgerEntryRecord[] = [];
  const nowIso = new Date().toISOString();

  order.items.forEach((line, idx) => {
    const idemKey = `sale:${order.id}:${idx}`;
    if (existingKeys.has(idemKey)) return;

    const tierMarkerIdx = line.itemId.indexOf('::tier:');
    const baseLineItemId = tierMarkerIdx === -1 ? line.itemId : line.itemId.slice(0, tierMarkerIdx);
    const matched = catalogItems.find((c) => c.id === line.itemId || c.id === baseLineItemId);
    const partnerId = matched?.ownerAccountId || matched?.ownerEmail || matched?.creator || 'HIMARA_PLATFORM';
    const partnerEmail = matched?.ownerEmail || undefined;
    const lineGrossCents = Math.max(0, toCents(line.priceUsd) * Math.max(1, Number(line.quantity || 1)));

    const split = computeOrderLineSplit(config, {
      grossCents: lineGrossCents,
      partnerId,
      partnerEmail,
      branch: line.branch,
      category: matched?.category,
      itemCommissionRatePercent: matched?.commissionRate,
      atIso: nowIso,
    });

    const branchKey = String(line.branch || '').toLowerCase();
    const holdDays =
      config.payoutPolicy.holdDaysByBranch[branchKey] ?? config.payoutPolicy.defaultHoldDays ?? 0;
    const releaseMs = Date.now() + Math.max(0, holdDays) * 24 * 60 * 60 * 1000;
    const immediateRelease = holdDays <= 0;

    const pendingId = `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    newEntries.push({
      id: pendingId,
      seq: nextSeq++,
      createdAt: nowIso,
      orderId: order.id,
      idempotencyKey: idemKey,
      partnerId,
      partnerEmail,
      itemId: line.itemId,
      itemTitle: line.title,
      branch: line.branch,
      entryType: 'PENDING_SALE',
      grossCents: split.grossCents,
      siteFeeCents: split.siteFeeCents,
      providerFeeCents: split.providerFeeCents,
      partnerDeltaCents: split.partnerCents,
      ruleSnapshot: split,
      releaseAt: new Date(releaseMs).toISOString(),
      released: immediateRelease,
      releasedAt: immediateRelease ? nowIso : undefined,
      discrepancyFlag: discrepancy || !split.checksumOk,
      discrepancyNote: discrepancy
        ? `Écart montant commande (${orderTotalCents}c) vs lignes (${linesGrossCents}c) — à vérifier`
        : !split.checksumOk
          ? 'Anomalie somme split — à vérifier'
          : undefined,
      actor,
      note: `Vente ${line.title} (x${line.quantity || 1})`,
    });

    if (immediateRelease) {
      newEntries.push({
        id: `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        seq: nextSeq++,
        createdAt: nowIso,
        orderId: order.id,
        idempotencyKey: `release:${pendingId}`,
        partnerId,
        partnerEmail,
        itemId: line.itemId,
        itemTitle: line.title,
        branch: line.branch,
        entryType: 'RELEASE_SALE',
        grossCents: 0,
        siteFeeCents: 0,
        providerFeeCents: 0,
        partnerDeltaCents: split.partnerCents,
        ruleSnapshot: split,
        released: true,
        releasedAt: nowIso,
        discrepancyFlag: discrepancy,
        actor,
        note: `Crédit disponible immédiat (${order.id})`,
      });
    }

    // Signal anti-fraude : auto-achat (acheteur == vendeur)
    const buyerId = String(order.buyerEmail || order.buyerContact || '').trim().toLowerCase();
    if (buyerId && partnerEmail && buyerId === partnerEmail.trim().toLowerCase()) {
      recordFraudAlert(ctx, {
        partnerId,
        partnerEmail,
        signalCode: 'SELF_PURCHASE',
        severity: 'warning',
        details: `Auto-achat détecté sur commande ${order.id} (${line.title}).`,
        relatedId: order.id,
      });
    }
  });

  if (newEntries.length > 0) {
    writePartnerLedger(ctx, [...newEntries, ...entries]);
  }
  return { recordedCount: newEntries.filter((e) => e.entryType === 'PENDING_SALE').length, discrepancy };
}

/**
 * Remboursement ou litige (chargeback) : annule ou crée une écriture de dette (solde négatif autorisé).
 */
export function recordOrderRefundOrChargeback(
  ctx: ProductionContext,
  orderId: string,
  kind: 'refund' | 'chargeback',
  actor: string,
  reason: string
): { reversedCount: number } {
  const entries = readPartnerLedger(ctx);
  const idemKey = `${kind}:${orderId}`;
  if (entries.some((e) => e.idempotencyKey === idemKey)) {
    return { reversedCount: 0 };
  }
  const saleLines = entries.filter((e) => e.orderId === orderId && e.entryType === 'PENDING_SALE');
  if (saleLines.length === 0) return { reversedCount: 0 };

  let nextSeq = entries.reduce((m, e) => Math.max(m, e.seq || 0), 0) + 1;
  const nowIso = new Date().toISOString();
  const additions: LedgerEntryRecord[] = [];
  const partnersAffected = new Set<string>();

  saleLines.forEach((sale, idx) => {
    // Si la vente n'était pas encore libérée, on la marque libérée + on débite ensuite pour annuler proprement
    if (!sale.released) {
      sale.released = true;
      sale.releasedAt = nowIso;
      additions.push({
        id: `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        seq: nextSeq++,
        createdAt: nowIso,
        orderId,
        idempotencyKey: `release:${sale.id}`,
        partnerId: sale.partnerId,
        partnerEmail: sale.partnerEmail,
        itemId: sale.itemId,
        itemTitle: sale.itemTitle,
        branch: sale.branch,
        entryType: 'RELEASE_SALE',
        grossCents: 0,
        siteFeeCents: 0,
        providerFeeCents: 0,
        partnerDeltaCents: sale.partnerDeltaCents,
        ruleSnapshot: sale.ruleSnapshot,
        released: true,
        releasedAt: nowIso,
        actor,
        note: `Régularisation avant ${kind === 'chargeback' ? 'litige' : 'remboursement'} (${orderId})`,
      });
    }

    additions.push({
      id: `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      seq: nextSeq++,
      createdAt: nowIso,
      orderId,
      idempotencyKey: idx === 0 ? idemKey : `${idemKey}:${idx}`,
      partnerId: sale.partnerId,
      partnerEmail: sale.partnerEmail,
      itemId: sale.itemId,
      itemTitle: sale.itemTitle,
      branch: sale.branch,
      entryType: kind === 'chargeback' ? 'CHARGEBACK_DEBT' : 'REVERSAL_REFUND',
      grossCents: sale.grossCents,
      siteFeeCents: sale.siteFeeCents,
      providerFeeCents: sale.providerFeeCents,
      partnerDeltaCents: -Math.abs(sale.partnerDeltaCents),
      ruleSnapshot: sale.ruleSnapshot,
      released: true,
      releasedAt: nowIso,
      actor,
      note: `${kind === 'chargeback' ? 'Litige / Chargeback' : 'Remboursement client'} : ${reason || orderId}`,
    });
    partnersAffected.add(sale.partnerId);
  });

  writePartnerLedger(ctx, [...additions, ...entries]);

  // Signal anti-fraude : pic de remboursements / litiges (>= 2 sur 30 jours)
  const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const updatedLedger = readPartnerLedger(ctx);
  for (const pid of partnersAffected) {
    const recentReversals = updatedLedger.filter(
      (e) =>
        e.partnerId === pid &&
        (e.entryType === 'REVERSAL_REFUND' || e.entryType === 'CHARGEBACK_DEBT') &&
        Date.parse(e.createdAt) >= monthAgo
    ).length;
    if (recentReversals >= 2) {
      recordFraudAlert(ctx, {
        partnerId: pid,
        signalCode: 'REFUND_SPIKE',
        severity: 'warning',
        details: `${recentReversals} remboursements/litiges enregistrés sur 30 jours pour ce partenaire.`,
        relatedId: orderId,
      });
    }
  }

  return { reversedCount: saleLines.length };
}

export function adminReleaseSaleEarly(
  ctx: ProductionContext,
  ledgerEntryId: string,
  actor: string,
  note: string
): { ok: boolean; error?: string } {
  const entries = readPartnerLedger(ctx);
  const target = entries.find((e) => e.id === ledgerEntryId && e.entryType === 'PENDING_SALE');
  if (!target) return { ok: false, error: 'Écriture en attente introuvable.' };
  const releaseKey = `release:${target.id}`;
  if (target.released || entries.some((e) => e.idempotencyKey === releaseKey)) {
    return { ok: false, error: 'Cette vente est déjà libérée.' };
  }
  const nowIso = new Date().toISOString();
  target.released = true;
  target.releasedAt = nowIso;
  const nextSeq = entries.reduce((m, e) => Math.max(m, e.seq || 0), 0) + 1;
  const releaseEntry: LedgerEntryRecord = {
    id: `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    seq: nextSeq,
    createdAt: nowIso,
    orderId: target.orderId,
    idempotencyKey: releaseKey,
    partnerId: target.partnerId,
    partnerEmail: target.partnerEmail,
    itemId: target.itemId,
    itemTitle: target.itemTitle,
    branch: target.branch,
    entryType: 'ADMIN_EARLY_RELEASE',
    grossCents: 0,
    siteFeeCents: 0,
    providerFeeCents: 0,
    partnerDeltaCents: target.partnerDeltaCents,
    ruleSnapshot: target.ruleSnapshot,
    released: true,
    releasedAt: nowIso,
    actor,
    note: `Libération anticipée Admin : ${note || 'Décision administrative'}`,
  };
  writePartnerLedger(ctx, [releaseEntry, ...entries]);
  appendCommissionAudit(ctx, {
    actor,
    scope: 'early_release',
    scopeKey: target.id,
    beforeValue: { released: false },
    afterValue: { released: true, releaseEntryId: releaseEntry.id },
    note: note || `Libération anticipée commande ${target.orderId}`,
  });
  return { ok: true };
}

// ============================================================================
// 5. COMPTES DE RÉCEPTION PARTENAIRE (MASQUÉS, VÉRIFIÉS PAR CODE, COOLDOWN)
// ============================================================================

export function readPayoutAccounts(ctx: ProductionContext): PayoutAccountRecord[] {
  return readJsonSafe<PayoutAccountRecord[]>(resolveFile(ctx, 'himara-payout-accounts.json'), []);
}

export function writePayoutAccounts(ctx: ProductionContext, list: PayoutAccountRecord[]): void {
  writeJsonSafe(ctx, 'himara-payout-accounts.json', list);
}

export function toPublicPayoutAccount(acc: PayoutAccountRecord) {
  return {
    id: acc.id,
    partnerId: acc.partnerId,
    providerType: acc.providerType,
    providerName: acc.providerName,
    maskedDestination: acc.maskedDestination,
    beneficiaryName: acc.beneficiaryName,
    country: acc.country || '',
    currency: acc.currency,
    verified: acc.verified,
    verifiedAt: acc.verifiedAt,
    isDefault: acc.isDefault,
    cooldownUntil: acc.cooldownUntil,
    createdAt: acc.createdAt,
    updatedAt: acc.updatedAt,
  };
}

export async function addOrUpdatePayoutAccount(
  ctx: ProductionContext,
  input: {
    partnerId: string;
    partnerEmail: string;
    partnerName: string;
    providerType: PayoutAccountRecord['providerType'];
    providerName: string;
    destination: string;
    beneficiaryName: string;
    country?: string;
    currency?: string;
    setAsDefault?: boolean;
  }
): Promise<{
  account: PayoutAccountRecord;
  testPreviewCode?: string;
  cooldownAppliedHours: number;
}> {
  const config = readPartnerFinanceConfig(ctx);
  const all = readPayoutAccounts(ctx);
  const nowIso = new Date().toISOString();
  const masked = maskDestinationValue(input.destination);
  const encrypted = encryptSensitiveString(ctx, input.destination.trim());
  const requireCode = config.payoutPolicy.requireEmailCodeForPayoutAccount !== false;
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');

  const cooldownHours = Math.max(0, config.payoutPolicy.payoutChangeCooldownHours);
  const cooldownUntil =
    cooldownHours > 0
      ? new Date(Date.now() + cooldownHours * 60 * 60 * 1000).toISOString()
      : undefined;

  // Vérifie si un autre partenaire utilise exactement la même destination
  for (const other of all) {
    if (other.partnerId !== input.partnerId) {
      const dec = decryptSensitiveString(ctx, other.encryptedDestination);
      if (dec && dec.trim().toLowerCase() === input.destination.trim().toLowerCase()) {
        recordFraudAlert(ctx, {
          partnerId: input.partnerId,
          partnerEmail: input.partnerEmail,
          signalCode: 'SHARED_PAYOUT_ACCOUNT',
          severity: 'warning',
          details: `Compte de réception identique partagé avec un autre partenaire (${other.partnerId}).`,
          relatedId: masked,
        });
        break;
      }
    }
  }

  const partnerHasExisting = all.some((a) => a.partnerId === input.partnerId);
  const makeDefault = Boolean(input.setAsDefault) || !partnerHasExisting;
  const nextAll = makeDefault
    ? all.map((a) => (a.partnerId === input.partnerId ? { ...a, isDefault: false } : a))
    : all;

  const record: PayoutAccountRecord = {
    id: `PAC-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    partnerId: input.partnerId,
    partnerEmail: input.partnerEmail,
    providerType: input.providerType,
    providerName: input.providerName.trim().slice(0, 80),
    maskedDestination: masked,
    encryptedDestination: encrypted,
    beneficiaryName: input.beneficiaryName.trim().slice(0, 120),
    country: input.country?.trim().slice(0, 60),
    currency: (input.currency || 'USD').trim().slice(0, 10),
    verified: !requireCode,
    verifiedAt: !requireCode ? nowIso : undefined,
    verificationCodeHash: requireCode ? codeHash : undefined,
    verificationExpiresAt: requireCode ? Date.now() + 20 * 60 * 1000 : undefined,
    isDefault: makeDefault,
    cooldownUntil,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  writePayoutAccounts(ctx, [record, ...nextAll]);

  // Alerte e-mail de sécurité + code de vérification
  if (input.partnerEmail) {
    await sendTransactionalEmail({
      to: input.partnerEmail,
      subject: `[${getSiteName()}] Vérification et alerte compte de réception`,
      text:
        `Bonjour ${input.partnerName},\n\n` +
        `Un nouveau compte de réception (${record.providerName} : ${masked}) a été ajouté sur votre espace partenaire.\n` +
        (requireCode
          ? `Votre code de vérification (valable 20 min) : ${code}\n`
          : `Ce compte est prêt selon la politique actuelle.\n`) +
        (cooldownHours > 0
          ? `Par sécurité, un délai de refroidissement de ${cooldownHours} heure(s) s'applique avant tout retrait.\n`
          : '') +
        `Si vous n'êtes pas à l'origine de cette action, connectez-vous immédiatement et révoquez vos sessions.\n`,
    });
  }

  return {
    account: record,
    testPreviewCode: getAppEnv() === 'test' && requireCode ? code : undefined,
    cooldownAppliedHours: cooldownHours,
  };
}

export function verifyPayoutAccountCode(
  ctx: ProductionContext,
  partnerId: string,
  accountId: string,
  code: string
): { ok: boolean; error?: string; account?: ReturnType<typeof toPublicPayoutAccount> } {
  const all = readPayoutAccounts(ctx);
  const idx = all.findIndex((a) => a.id === accountId && a.partnerId === partnerId);
  if (idx === -1) return { ok: false, error: 'Compte de réception introuvable.' };
  const target = all[idx];
  if (target.verified) {
    return { ok: true, account: toPublicPayoutAccount(target) };
  }
  const suppliedHash = crypto.createHash('sha256').update(code.trim()).digest('hex');
  if (
    !target.verificationCodeHash ||
    !target.verificationExpiresAt ||
    Date.now() > target.verificationExpiresAt ||
    target.verificationCodeHash !== suppliedHash
  ) {
    return { ok: false, error: 'Code de vérification invalide ou expiré.' };
  }
  all[idx] = {
    ...target,
    verified: true,
    verifiedAt: new Date().toISOString(),
    verificationCodeHash: undefined,
    verificationExpiresAt: undefined,
    updatedAt: new Date().toISOString(),
  };
  writePayoutAccounts(ctx, all);
  return { ok: true, account: toPublicPayoutAccount(all[idx]) };
}

// ============================================================================
// 6. RETRAITS PARTENAIRES AUTOMATISÉS / SEMI-AUTO / MANUELS + ANTI-FRAUDE
// ============================================================================

export function readPartnerWithdrawalsV2(ctx: ProductionContext): PartnerWithdrawalRecord[] {
  return readJsonSafe<PartnerWithdrawalRecord[]>(
    resolveFile(ctx, 'himara-partner-withdrawals.json'),
    []
  );
}

export function writePartnerWithdrawalsV2(
  ctx: ProductionContext,
  list: PartnerWithdrawalRecord[]
): void {
  writeJsonSafe(ctx, 'himara-partner-withdrawals.json', list);
}

export function readFraudAlerts(ctx: ProductionContext): FraudAlertRecord[] {
  return readJsonSafe<FraudAlertRecord[]>(resolveFile(ctx, 'himara-fraud-alerts.json'), []);
}

export function recordFraudAlert(
  ctx: ProductionContext,
  input: Omit<FraudAlertRecord, 'id' | 'timestamp'>
): FraudAlertRecord {
  const list = readFraudAlerts(ctx);
  const rec: FraudAlertRecord = {
    id: `FRD-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    timestamp: new Date().toISOString(),
    ...input,
  };
  writeJsonSafe(ctx, 'himara-fraud-alerts.json', [rec, ...list].slice(0, 300));
  return rec;
}

async function attemptAutomaticPspTransfer(
  ctx: ProductionContext,
  withdrawal: PartnerWithdrawalRecord,
  account: PayoutAccountRecord
): Promise<{
  outcome: 'paid' | 'pending_admin' | 'verify';
  ref?: string;
  rawStatus?: string;
}> {
  // En mode test, simule un virement réussi si PSP est en mode test ou laisse en attente selon le choix
  if (getAppEnv() === 'test') {
    return {
      outcome: 'paid',
      ref: `TEST-PAYOUT-${withdrawal.id}`,
      rawStatus: 'TEST_MODE_SUCCEEDED',
    };
  }

  const dest = decryptSensitiveString(ctx, account.encryptedDestination);
  if (!dest) {
    return { outcome: 'verify', rawStatus: 'DESTINATION_DECRYPT_EMPTY' };
  }

  // Flutterwave Transfert si clé configurée et mobile_money ou bank
  const flwKey = (process.env.FLUTTERWAVE_SECRET_KEY || '').trim();
  if (flwKey && (account.providerType === 'mobile_money' || account.providerType === 'bank')) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 12000);
      const resp = await fetch('https://api.flutterwave.com/v3/transfers', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${flwKey}`,
        },
        body: JSON.stringify({
          account_bank: account.providerType === 'mobile_money' ? 'MPS' : '044',
          account_number: dest,
          amount: fromCents(withdrawal.netPayoutCents),
          currency: account.currency || 'USD',
          narration: `Himara Render payout ${withdrawal.id}`,
          reference: withdrawal.id,
          debit_currency: account.currency || 'USD',
        }),
      });
      clearTimeout(t);
      const json = (await resp.json().catch(() => ({}))) as {
        status?: string;
        data?: { id?: number | string; status?: string };
      };
      if (resp.ok && json.status === 'success') {
        return {
          outcome: 'paid',
          ref: String(json.data?.id || withdrawal.id),
          rawStatus: String(json.data?.status || 'SUCCESS'),
        };
      }
      // Statut inconnu ou timeout -> jamais repayer automatiquement : marquer "À vérifier"
      if (resp.status >= 500) {
        return { outcome: 'verify', rawStatus: `FLW_HTTP_${resp.status}` };
      }
      return { outcome: 'pending_admin', rawStatus: `FLW_${json.status || resp.status}` };
    } catch {
      return { outcome: 'verify', rawStatus: 'FLW_NETWORK_UNCERTAIN' };
    }
  }

  // Sans API PSP Transfert configurée -> reste en file d'exécution Admin sécurisée (zéro invention)
  return { outcome: 'pending_admin', rawStatus: 'PSP_PAYOUT_NOT_CONFIGURED' };
}

export async function requestPartnerWithdrawal(
  ctx: ProductionContext,
  input: {
    partnerId: string;
    partnerName: string;
    partnerEmail: string;
    partnerCreatedAt?: string;
    payoutAccountId: string;
    requestedCents?: number; // Si absent et withdrawAll = true -> tout le disponible
    withdrawAll?: boolean;
    idempotencyKey?: string;
  }
): Promise<{
  ok: boolean;
  statusCode: number;
  error?: string;
  withdrawal?: PartnerWithdrawalRecord;
  balances?: PartnerBalances;
}> {
  processMaturedLedgerEntries(ctx);
  const config = readPartnerFinanceConfig(ctx);
  const allWithdrawals = readPartnerWithdrawalsV2(ctx);

  if (input.idempotencyKey) {
    const existing = allWithdrawals.find(
      (w) => w.idempotencyKey === input.idempotencyKey && w.partnerId === input.partnerId
    );
    if (existing) {
      const ledger = readPartnerLedger(ctx);
      return {
        ok: true,
        statusCode: 200,
        withdrawal: existing,
        balances: computePartnerBalances(ledger, [input.partnerId, input.partnerEmail]),
      };
    }
  }

  const accounts = readPayoutAccounts(ctx).filter((a) => a.partnerId === input.partnerId);
  const payoutAcc = accounts.find((a) => a.id === input.payoutAccountId);
  if (!payoutAcc) {
    return { ok: false, statusCode: 404, error: 'Compte de réception introuvable.' };
  }
  if (!payoutAcc.verified) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Veuillez d’abord vérifier ce compte de réception avec le code reçu par e-mail.',
    };
  }

  const ledger = readPartnerLedger(ctx);
  const balances = computePartnerBalances(ledger, [input.partnerId, input.partnerEmail]);

  if (balances.negativeDebtCents > 0) {
    return {
      ok: false,
      statusCode: 409,
      error: `Retraits bloqués : solde débiteur de ${fromCents(balances.negativeDebtCents).toFixed(2)} USD suite à un remboursement ou litige. Ce montant est déduit des prochaines ventes.`,
      balances,
    };
  }

  const requestedCents = input.withdrawAll
    ? balances.availableCents
    : Math.round(Number(input.requestedCents || 0));

  if (!Number.isFinite(requestedCents) || requestedCents <= 0) {
    return { ok: false, statusCode: 400, error: 'Montant de retrait invalide.', balances };
  }
  if (requestedCents > balances.availableCents) {
    return {
      ok: false,
      statusCode: 400,
      error: `Solde disponible insuffisant (${fromCents(balances.availableCents).toFixed(2)} USD).`,
      balances,
    };
  }
  if (config.payoutPolicy.minWithdrawalCents > 0 && requestedCents < config.payoutPolicy.minWithdrawalCents) {
    return {
      ok: false,
      statusCode: 400,
      error: `Montant minimum de retrait : ${fromCents(config.payoutPolicy.minWithdrawalCents).toFixed(2)} USD.`,
      balances,
    };
  }
  if (config.payoutPolicy.maxWithdrawalCents > 0 && requestedCents > config.payoutPolicy.maxWithdrawalCents) {
    return {
      ok: false,
      statusCode: 400,
      error: `Montant maximum par retrait : ${fromCents(config.payoutPolicy.maxWithdrawalCents).toFixed(2)} USD.`,
      balances,
    };
  }

  // Plafond progressif nouveau partenaire
  if (config.payoutPolicy.newPartnerMaxWithdrawalCents > 0 && input.partnerCreatedAt) {
    const ageDays = (Date.now() - Date.parse(input.partnerCreatedAt)) / (24 * 60 * 60 * 1000);
    if (!Number.isNaN(ageDays) && ageDays < config.payoutPolicy.newPartnerAgeDays) {
      if (requestedCents > config.payoutPolicy.newPartnerMaxWithdrawalCents) {
        return {
          ok: false,
          statusCode: 400,
          error: `Plafond nouveau partenaire (${config.payoutPolicy.newPartnerAgeDays} premiers jours) : ${fromCents(config.payoutPolicy.newPartnerMaxWithdrawalCents).toFixed(2)} USD max.`,
          balances,
        };
      }
    }
  }

  // Limites journalières / mensuelles
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const monthStart = new Date(Date.UTC(dayStart.getUTCFullYear(), dayStart.getUTCMonth(), 1));
  const partnerActiveWdr = allWithdrawals.filter(
    (w) => w.partnerId === input.partnerId && w.status !== 'Refusé'
  );
  const todayWdr = partnerActiveWdr.filter((w) => Date.parse(w.createdAt) >= dayStart.getTime());
  const monthWdr = partnerActiveWdr.filter((w) => Date.parse(w.createdAt) >= monthStart.getTime());

  if (config.payoutPolicy.maxDailyCount > 0 && todayWdr.length >= config.payoutPolicy.maxDailyCount) {
    recordFraudAlert(ctx, {
      partnerId: input.partnerId,
      partnerEmail: input.partnerEmail,
      signalCode: 'BURST_WITHDRAWALS',
      severity: 'warning',
      details: `Tentative de ${todayWdr.length + 1} retraits le même jour.`,
    });
    return {
      ok: false,
      statusCode: 429,
      error: `Nombre maximum de retraits journaliers atteint (${config.payoutPolicy.maxDailyCount}).`,
      balances,
    };
  }
  const todaySum = todayWdr.reduce((s, w) => s + w.requestedCents, 0);
  if (config.payoutPolicy.dailyLimitCents > 0 && todaySum + requestedCents > config.payoutPolicy.dailyLimitCents) {
    return {
      ok: false,
      statusCode: 400,
      error: `Limite journalière dépassée (${fromCents(config.payoutPolicy.dailyLimitCents).toFixed(2)} USD).`,
      balances,
    };
  }
  const monthSum = monthWdr.reduce((s, w) => s + w.requestedCents, 0);
  if (config.payoutPolicy.monthlyLimitCents > 0 && monthSum + requestedCents > config.payoutPolicy.monthlyLimitCents) {
    return {
      ok: false,
      statusCode: 400,
      error: `Limite mensuelle dépassée (${fromCents(config.payoutPolicy.monthlyLimitCents).toFixed(2)} USD).`,
      balances,
    };
  }

  // Cooldown après changement de compte de réception
  const fraudSignals: string[] = [];
  if (payoutAcc.cooldownUntil && Date.parse(payoutAcc.cooldownUntil) > Date.now()) {
    fraudSignals.push('WITHDRAWAL_RIGHT_AFTER_PAYOUT_CHANGE');
    recordFraudAlert(ctx, {
      partnerId: input.partnerId,
      partnerEmail: input.partnerEmail,
      signalCode: 'WITHDRAWAL_RIGHT_AFTER_PAYOUT_CHANGE',
      severity: 'warning',
      details: `Demande de retrait pendant la fenêtre de sécurité après modification du compte de réception (déblocage ${payoutAcc.cooldownUntil}).`,
      relatedId: payoutAcc.id,
    });
    return {
      ok: false,
      statusCode: 423,
      error: `Compte de réception récemment modifié. Retrait bloqué jusqu'au ${new Date(payoutAcc.cooldownUntil).toLocaleString('fr-FR')} par sécurité.`,
      balances,
    };
  }

  if (todayWdr.length >= 2) {
    fraudSignals.push('BURST_WITHDRAWALS');
  }

  const payoutFeeCents = Math.min(
    requestedCents,
    Math.round((requestedCents * Math.max(0, config.providerFees.payoutPercentBps)) / 10000) +
      Math.max(0, config.providerFees.payoutFixedCents)
  );
  const netPayoutCents = Math.max(0, requestedCents - payoutFeeCents);

  const nowIso = new Date().toISOString();
  const wdrId = `WDR-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  // Étape 1 atomique : réserver la somme dans le grand livre AVANT tout appel prestataire
  let nextSeq = ledger.reduce((m, e) => Math.max(m, e.seq || 0), 0) + 1;
  const reserveEntry: LedgerEntryRecord = {
    id: `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    seq: nextSeq++,
    createdAt: nowIso,
    orderId: wdrId,
    idempotencyKey: `wdr-reserve:${wdrId}`,
    partnerId: input.partnerId,
    partnerEmail: input.partnerEmail,
    entryType: 'WITHDRAWAL_RESERVE',
    grossCents: requestedCents,
    siteFeeCents: 0,
    providerFeeCents: payoutFeeCents,
    partnerDeltaCents: -requestedCents,
    ruleSnapshot: {
      grossCents: requestedCents,
      siteFeeCents: 0,
      providerFeeCents: payoutFeeCents,
      partnerCents: netPayoutCents,
      appliedRuleId: 'payout-reserve',
      appliedRuleLabel: 'Réservation retrait partenaire',
      appliedRuleScope: 'global',
      effectivePercent: 0,
      feeBearer: 'partner',
      promoZeroApplied: false,
      checksumOk: true,
    },
    released: true,
    releasedAt: nowIso,
    actor: input.partnerEmail || input.partnerId,
    note: `Réservation retrait vers ${payoutAcc.providerName} (${payoutAcc.maskedDestination})`,
  };
  writePartnerLedger(ctx, [reserveEntry, ...ledger]);

  const mode = config.payoutPolicy.mode;
  const shouldAutoExecute =
    fraudSignals.length === 0 &&
    (mode === 'auto' ||
      (mode === 'semi_auto' &&
        config.payoutPolicy.autoThresholdCents > 0 &&
        requestedCents <= config.payoutPolicy.autoThresholdCents));

  let initialStatus: PartnerWithdrawalStatus = 'En attente validation admin';
  let pspRef: string | undefined;
  let pspRaw: string | undefined;

  const rec: PartnerWithdrawalRecord = {
    id: wdrId,
    idempotencyKey: input.idempotencyKey,
    partnerId: input.partnerId,
    partnerName: input.partnerName,
    partnerEmail: input.partnerEmail,
    payoutAccountId: payoutAcc.id,
    providerName: payoutAcc.providerName,
    maskedDestination: payoutAcc.maskedDestination,
    requestedCents,
    payoutFeeCents,
    netPayoutCents,
    modeUsed: mode,
    status: initialStatus,
    fraudSignals,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (shouldAutoExecute) {
    rec.status = 'En cours';
    const execRes = await attemptAutomaticPspTransfer(ctx, rec, payoutAcc);
    pspRef = execRes.ref;
    pspRaw = execRes.rawStatus;
    if (execRes.outcome === 'paid') {
      rec.status = 'Payé';
      rec.pspTransferRef = pspRef;
      rec.pspRawStatus = pspRaw;
      const latestLedger = readPartnerLedger(ctx);
      const paidEntry: LedgerEntryRecord = {
        ...reserveEntry,
        id: `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        seq: latestLedger.reduce((m, e) => Math.max(m, e.seq || 0), 0) + 1,
        idempotencyKey: `wdr-paid:${wdrId}`,
        entryType: 'WITHDRAWAL_PAID',
        actor: 'Automate Payout',
        note: `Virement payé (${pspRef || wdrId})`,
      };
      writePartnerLedger(ctx, [paidEntry, ...latestLedger]);
    } else if (execRes.outcome === 'verify') {
      rec.status = 'À vérifier';
      rec.pspRawStatus = pspRaw;
    } else {
      rec.status = 'En attente validation admin';
      rec.pspRawStatus = pspRaw;
    }
  }

  rec.updatedAt = new Date().toISOString();
  writePartnerWithdrawalsV2(ctx, [rec, ...allWithdrawals]);

  const finalBalances = computePartnerBalances(readPartnerLedger(ctx), [
    input.partnerId,
    input.partnerEmail,
  ]);
  return { ok: true, statusCode: 201, withdrawal: rec, balances: finalBalances };
}

export async function decidePartnerWithdrawal(
  ctx: ProductionContext,
  withdrawalId: string,
  decision: 'approve' | 'reject' | 'request_info' | 'mark_verified_paid',
  actor: string,
  note: string
): Promise<{ ok: boolean; statusCode: number; error?: string; withdrawal?: PartnerWithdrawalRecord }> {
  const list = readPartnerWithdrawalsV2(ctx);
  const idx = list.findIndex((w) => w.id === withdrawalId);
  if (idx === -1) return { ok: false, statusCode: 404, error: 'Demande de retrait introuvable.' };

  const current = list[idx];
  const ledger = readPartnerLedger(ctx);
  const nowIso = new Date().toISOString();
  const nextSeq = ledger.reduce((m, e) => Math.max(m, e.seq || 0), 0) + 1;

  if (decision === 'request_info') {
    list[idx] = {
      ...current,
      status: 'Information demandée',
      requestedInfoNote: note || 'Merci de fournir un justificatif complémentaire.',
      updatedAt: nowIso,
    };
    writePartnerWithdrawalsV2(ctx, list);
    return { ok: true, statusCode: 200, withdrawal: list[idx] };
  }

  if (decision === 'reject') {
    if (current.status === 'Payé' || current.status === 'Refusé') {
      return { ok: false, statusCode: 409, error: `Impossible de refuser un retrait au statut « ${current.status} ».` };
    }
    const releaseKey = `wdr-release:${current.id}`;
    if (!ledger.some((e) => e.idempotencyKey === releaseKey)) {
      ledger.unshift({
        id: `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        seq: nextSeq,
        createdAt: nowIso,
        orderId: current.id,
        idempotencyKey: releaseKey,
        partnerId: current.partnerId,
        partnerEmail: current.partnerEmail,
        entryType: 'WITHDRAWAL_RELEASE',
        grossCents: current.requestedCents,
        siteFeeCents: 0,
        providerFeeCents: 0,
        partnerDeltaCents: current.requestedCents,
        ruleSnapshot: {
          grossCents: current.requestedCents,
          siteFeeCents: 0,
          providerFeeCents: 0,
          partnerCents: current.requestedCents,
          appliedRuleId: 'withdrawal-refund',
          appliedRuleLabel: 'Libération réserve après refus',
          appliedRuleScope: 'global',
          effectivePercent: 0,
          feeBearer: 'partner',
          promoZeroApplied: false,
          checksumOk: true,
        },
        released: true,
        releasedAt: nowIso,
        actor,
        note: `Retrait refusé : ${note || 'Refus Administrateur'}`,
      });
      writePartnerLedger(ctx, ledger);
    }
    list[idx] = {
      ...current,
      status: 'Refusé',
      adminNote: note || 'Refusé par l’Administrateur.',
      updatedAt: nowIso,
    };
    writePartnerWithdrawalsV2(ctx, list);
    return { ok: true, statusCode: 200, withdrawal: list[idx] };
  }

  // Approve ou mark_verified_paid : jamais double-payer un retrait déjà "Payé" ou "À vérifier" sans action explicite mark_verified_paid
  if (current.status === 'Payé') {
    return { ok: false, statusCode: 409, error: 'Ce retrait est déjà payé.' };
  }
  if (current.status === 'À vérifier' && decision === 'approve') {
    return {
      ok: false,
      statusCode: 409,
      error: 'Ce retrait est marqué « À vérifier » suite à une réponse inconnue du PSP. Vérifiez côté PSP puis validez avec confirmation explicite.',
    };
  }

  const paidKey = `wdr-paid:${current.id}`;
  if (!ledger.some((e) => e.idempotencyKey === paidKey)) {
    ledger.unshift({
      id: `LED-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      seq: nextSeq,
      createdAt: nowIso,
      orderId: current.id,
      idempotencyKey: paidKey,
      partnerId: current.partnerId,
      partnerEmail: current.partnerEmail,
      entryType: 'WITHDRAWAL_PAID',
      grossCents: current.requestedCents,
      siteFeeCents: 0,
      providerFeeCents: current.payoutFeeCents,
      partnerDeltaCents: -current.requestedCents,
      ruleSnapshot: {
        grossCents: current.requestedCents,
        siteFeeCents: 0,
        providerFeeCents: current.payoutFeeCents,
        partnerCents: current.netPayoutCents,
        appliedRuleId: 'withdrawal-paid',
        appliedRuleLabel: 'Paiement retrait validé',
        appliedRuleScope: 'global',
        effectivePercent: 0,
        feeBearer: 'partner',
        promoZeroApplied: false,
        checksumOk: true,
      },
      released: true,
      releasedAt: nowIso,
      actor,
      note: note || 'Validation paiement retrait Administrateur',
    });
    writePartnerLedger(ctx, ledger);
  }

  list[idx] = {
    ...current,
    status: 'Payé',
    adminNote: note || current.adminNote || 'Approuvé & Payé',
    pspTransferRef: current.pspTransferRef || `ADM-${current.id}`,
    updatedAt: nowIso,
  };
  writePartnerWithdrawalsV2(ctx, list);
  return { ok: true, statusCode: 200, withdrawal: list[idx] };
}

// ============================================================================
// 7. RÉCONCILIATION QUOTIDIENNE & EXPORTS
// ============================================================================

export function runDailyReconciliation(
  ctx: ProductionContext,
  orders: OrderSplitCandidate[],
  actor: string
): ReconciliationRunRecord {
  processMaturedLedgerEntries(ctx);
  const ledger = readPartnerLedger(ctx);
  const saleLines = ledger.filter((e) => e.entryType === 'PENDING_SALE');

  const paidOrders = orders.filter(
    (o) => o.status === 'Payée & Confirmée' || o.status === 'Confirmée (Gratuit)'
  );
  const paidOrdersMissingLedger: string[] = [];
  const discrepancies: ReconciliationRunRecord['discrepancies'] = [];

  for (const o of paidOrders) {
    const orderLines = saleLines.filter((l) => l.orderId === o.id);
    if (orderLines.length === 0) {
      paidOrdersMissingLedger.push(o.id);
      continue;
    }
    const orderGrossCents = toCents(o.totalUsd);
    const ledgerGrossCents = orderLines.reduce((s, l) => s + l.grossCents, 0);
    if (Math.abs(orderGrossCents - ledgerGrossCents) > 2) {
      discrepancies.push({
        orderId: o.id,
        orderGrossCents,
        ledgerGrossCents,
        reason: 'Écart entre le total commande et les lignes du grand livre',
      });
    }
  }

  const grossCents = saleLines.reduce((s, l) => s + l.grossCents, 0);
  const siteFeeCents = saleLines.reduce((s, l) => s + l.siteFeeCents, 0);
  const providerFeeCents = saleLines.reduce((s, l) => s + l.providerFeeCents, 0);
  const partnerGrossEarnedCents = saleLines.reduce((s, l) => s + l.partnerDeltaCents, 0);
  const equationDeltaCents =
    grossCents - siteFeeCents - providerFeeCents - partnerGrossEarnedCents;

  // Agrégation par partenaire pour liabilities exactes
  const partnerIds = Array.from(new Set(ledger.map((l) => l.partnerId)));
  let partnerPendingCents = 0;
  let partnerAvailableCents = 0;
  let partnerWithdrawnPaidCents = 0;
  let partnerReservedCents = 0;
  let partnerNegativeDebtCents = 0;
  for (const pid of partnerIds) {
    const bal = computePartnerBalances(ledger, [pid]);
    partnerPendingCents += bal.pendingCents;
    partnerAvailableCents += bal.availableCents;
    partnerWithdrawnPaidCents += bal.withdrawnPaidCents;
    partnerReservedCents += bal.reservedWithdrawalCents;
    partnerNegativeDebtCents += bal.negativeDebtCents;
  }
  const partnerRefundsDebitCents = ledger
    .filter((l) => l.entryType === 'REVERSAL_REFUND' || l.entryType === 'CHARGEBACK_DEBT')
    .reduce((s, l) => s + Math.abs(l.partnerDeltaCents), 0);

  const report: ReconciliationRunRecord = {
    id: `REC-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    runAt: new Date().toISOString(),
    actor,
    ordersChecked: paidOrders.length,
    paidOrdersMissingLedger,
    discrepancies,
    totals: {
      grossCents,
      siteFeeCents,
      providerFeeCents,
      partnerGrossEarnedCents,
      partnerRefundsDebitCents,
      partnerPendingCents,
      partnerAvailableCents,
      partnerWithdrawnPaidCents,
      partnerReservedCents,
      partnerNegativeDebtCents,
      equationDeltaCents,
    },
  };

  const runs = readJsonSafe<ReconciliationRunRecord[]>(
    resolveFile(ctx, 'himara-reconciliation-runs.json'),
    []
  );
  writeJsonSafe(ctx, 'himara-reconciliation-runs.json', [report, ...runs].slice(0, 60));
  return report;
}

export function readReconciliationRuns(ctx: ProductionContext): ReconciliationRunRecord[] {
  return readJsonSafe<ReconciliationRunRecord[]>(
    resolveFile(ctx, 'himara-reconciliation-runs.json'),
    []
  );
}

// ============================================================================
// 8. SITES PUBLICS OUVERTS (CRÉATION SANS OBSTACLE)
// ============================================================================

export function readPublicSites(ctx: ProductionContext): PublicSiteRecord[] {
  return readJsonSafe<PublicSiteRecord[]>(resolveFile(ctx, 'himara-public-sites.json'), []);
}

export function writePublicSites(ctx: ProductionContext, sites: PublicSiteRecord[]): void {
  writeJsonSafe(ctx, 'himara-public-sites.json', sites);
}

export function slugifySiteName(raw: string): string {
  const base = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `site-${Date.now().toString(36)}`;
}

// ============================================================================
// 9. SESSIONS, ERREURS GROUPÉES & RETOURS UTILISATEURS
// ============================================================================

export function readUserSessions(ctx: ProductionContext): UserSessionRecord[] {
  return readJsonSafe<UserSessionRecord[]>(resolveFile(ctx, 'himara-user-sessions.json'), []);
}

export function registerOrTouchUserSession(
  ctx: ProductionContext,
  accountId: string,
  sessionId: string,
  userAgent: string,
  ip: string
): void {
  const all = readUserSessions(ctx);
  const nowIso = new Date().toISOString();
  const cleanUa = String(userAgent || 'Navigateur / App').slice(0, 140);
  const ipPrefix = String(ip || '').split('.').slice(0, 3).join('.') || 'local';
  const idx = all.findIndex((s) => s.sessionId === sessionId);
  if (idx !== -1) {
    all[idx] = { ...all[idx], lastSeenAt: nowIso, userAgent: cleanUa };
    writeJsonSafe(ctx, 'himara-user-sessions.json', all.slice(0, 500));
    return;
  }
  const next: UserSessionRecord = {
    sessionId,
    accountId,
    userAgent: cleanUa,
    ipPrefix,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  };
  writeJsonSafe(ctx, 'himara-user-sessions.json', [next, ...all].slice(0, 500));
}

export function isUserSessionRevoked(ctx: ProductionContext, sessionId: string): boolean {
  const all = readUserSessions(ctx);
  const found = all.find((s) => s.sessionId === sessionId);
  return Boolean(found?.revokedAt);
}

export function revokeUserSessionById(
  ctx: ProductionContext,
  accountId: string,
  sessionId: string
): boolean {
  const all = readUserSessions(ctx);
  const idx = all.findIndex((s) => s.sessionId === sessionId && s.accountId === accountId);
  if (idx === -1) return false;
  all[idx] = { ...all[idx], revokedAt: new Date().toISOString() };
  writeJsonSafe(ctx, 'himara-user-sessions.json', all);
  return true;
}

export function readErrorGroups(ctx: ProductionContext): GroupedErrorRecord[] {
  return readJsonSafe<GroupedErrorRecord[]>(resolveFile(ctx, 'himara-error-groups.json'), []);
}

export function recordGroupedError(
  ctx: ProductionContext,
  input: {
    source: 'client' | 'server';
    name: string;
    message: string;
    routePath?: string;
    statusCode?: number;
    stack?: string;
  }
): GroupedErrorRecord {
  const cleanName = String(input.name || 'Error').slice(0, 80);
  // Masquage des secrets/PII éventuels avant stockage
  const cleanMsg = String(input.message || 'Erreur inconnue')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [MASKED]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
    .slice(0, 260);
  const cleanRoute = String(input.routePath || '/').slice(0, 120);
  const signature = crypto
    .createHash('sha1')
    .update(`${input.source}|${cleanName}|${cleanMsg}|${cleanRoute}`)
    .digest('hex')
    .slice(0, 16);

  const list = readErrorGroups(ctx);
  const nowIso = new Date().toISOString();
  const idx = list.findIndex((g) => g.signature === signature);
  if (idx !== -1) {
    list[idx] = {
      ...list[idx],
      occurrences: list[idx].occurrences + 1,
      lastSeenAt: nowIso,
      resolved: false,
      sampleStack: input.stack ? String(input.stack).slice(0, 800) : list[idx].sampleStack,
    };
    writeJsonSafe(ctx, 'himara-error-groups.json', list);
    return list[idx];
  }

  const created: GroupedErrorRecord = {
    signature,
    source: input.source,
    name: cleanName,
    message: cleanMsg,
    routePath: cleanRoute,
    statusCode: input.statusCode,
    occurrences: 1,
    firstSeenAt: nowIso,
    lastSeenAt: nowIso,
    sampleStack: input.stack ? String(input.stack).slice(0, 800) : undefined,
    resolved: false,
  };
  writeJsonSafe(ctx, 'himara-error-groups.json', [created, ...list].slice(0, 200));
  return created;
}

export function readUserFeedback(ctx: ProductionContext): UserFeedbackRecord[] {
  return readJsonSafe<UserFeedbackRecord[]>(resolveFile(ctx, 'himara-user-feedback.json'), []);
}

export function appendUserFeedback(
  ctx: ProductionContext,
  input: Omit<UserFeedbackRecord, 'id' | 'createdAt'>
): UserFeedbackRecord {
  const list = readUserFeedback(ctx);
  const rec: UserFeedbackRecord = {
    id: `FBK-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    rating: Math.min(5, Math.max(1, Math.round(Number(input.rating || 5)))),
    category: String(input.category || 'Général').slice(0, 60),
    message: String(input.message || '').trim().slice(0, 1200),
    routePath: input.routePath?.slice(0, 120),
    actorEmail: input.actorEmail?.slice(0, 120),
    createdAt: new Date().toISOString(),
  };
  writeJsonSafe(ctx, 'himara-user-feedback.json', [rec, ...list].slice(0, 400));
  return rec;
}

// ============================================================================
// 10. ESPACE AVIS, COMMENTAIRES & APPRÉCIATIONS CLIENTS
// ============================================================================

export function readClientAppreciations(ctx: ProductionContext): ServerClientAppreciationRecord[] {
  return readJsonSafe<ServerClientAppreciationRecord[]>(
    resolveFile(ctx, 'himara-client-appreciations.json'),
    []
  );
}

export function appendClientAppreciation(
  ctx: ProductionContext,
  input: {
    branch?: string;
    itemId?: string;
    itemTitle?: string;
    authorName: string;
    authorCity?: string;
    rating: number;
    appreciationTag: string;
    comment: string;
    verifiedPurchase: boolean;
  }
): ServerClientAppreciationRecord {
  const list = readClientAppreciations(ctx);
  const rec: ServerClientAppreciationRecord = {
    id: `APR-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    branch: input.branch?.trim().slice(0, 40) || 'evenement',
    itemId: input.itemId?.trim().slice(0, 120) || undefined,
    itemTitle: input.itemTitle?.trim().slice(0, 160) || undefined,
    authorName: input.authorName.trim().slice(0, 80) || 'Client Himara',
    authorCity: input.authorCity?.trim().slice(0, 80) || undefined,
    rating: Math.min(5, Math.max(1, Math.round(Number(input.rating || 5)))),
    appreciationTag: input.appreciationTag.trim().slice(0, 60) || 'Expérience client',
    comment: input.comment.trim().slice(0, 800),
    verifiedPurchase: Boolean(input.verifiedPurchase),
    helpfulCount: 0,
    moderatedStatus: 'Publié',
    createdAt: new Date().toISOString(),
  };
  writeJsonSafe(ctx, 'himara-client-appreciations.json', [rec, ...list].slice(0, 600));
  return rec;
}

export function voteHelpfulClientAppreciation(
  ctx: ProductionContext,
  id: string
): ServerClientAppreciationRecord | null {
  const list = readClientAppreciations(ctx);
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  list[idx] = {
    ...list[idx],
    helpfulCount: Math.max(0, Number(list[idx].helpfulCount || 0)) + 1,
  };
  writeJsonSafe(ctx, 'himara-client-appreciations.json', list);
  return list[idx];
}

export function moderateOrReplyClientAppreciation(
  ctx: ProductionContext,
  id: string,
  action: {
    moderatedStatus?: 'Publié' | 'Masqué';
    adminReply?: string;
    adminReplyAuthor?: string;
  }
): ServerClientAppreciationRecord | null {
  const list = readClientAppreciations(ctx);
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const current = list[idx];
  list[idx] = {
    ...current,
    moderatedStatus: action.moderatedStatus ?? current.moderatedStatus,
    adminReply:
      action.adminReply !== undefined ? action.adminReply.trim().slice(0, 600) : current.adminReply,
    adminReplyAt: action.adminReply !== undefined ? new Date().toISOString() : current.adminReplyAt,
    adminReplyAuthor:
      action.adminReply !== undefined
        ? action.adminReplyAuthor || 'Administrateur Himara Render'
        : current.adminReplyAuthor,
  };
  writeJsonSafe(ctx, 'himara-client-appreciations.json', list);
  return list[idx];
}
