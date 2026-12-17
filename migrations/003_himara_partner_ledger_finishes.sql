-- ============================================================================
-- Migration 003 : Moteur Financier Partenaire (Double Entrée en Centimes),
-- Comptes de Réception, Retraits Automatisés, Remboursements/Litiges,
-- Anti-Fraude, Sites Publics Ouverts, Sessions, Erreurs Groupées & Feedback
-- Compatible PostgreSQL 14+ (Render / Supabase / Neon)
-- ============================================================================

-- UP -------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS himara_partner_finance_config (
  config_key TEXT PRIMARY KEY,
  payload_json JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS himara_commission_audit (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  scope TEXT NOT NULL,
  scope_key TEXT NOT NULL,
  before_json JSONB,
  after_json JSONB NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS himara_partner_payout_accounts (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL,
  partner_email TEXT,
  provider_type TEXT NOT NULL, -- mobile_money | bank | paypal | stripe_connect
  provider_name TEXT NOT NULL,
  masked_destination TEXT NOT NULL,
  encrypted_destination TEXT NOT NULL,
  beneficiary_name TEXT NOT NULL,
  country TEXT,
  currency TEXT NOT NULL DEFAULT 'USD',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  verification_code_hash TEXT,
  verification_expires_at BIGINT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  cooldown_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payout_accounts_partner ON himara_partner_payout_accounts(partner_id);

CREATE TABLE IF NOT EXISTS himara_partner_ledger_entries (
  id TEXT PRIMARY KEY,
  entry_seq BIGSERIAL,
  order_id TEXT NOT NULL,
  idempotency_key TEXT UNIQUE,
  partner_id TEXT NOT NULL,
  partner_email TEXT,
  item_id TEXT,
  item_title TEXT,
  branch TEXT,
  entry_type TEXT NOT NULL, -- PENDING_SALE | RELEASE_SALE | WITHDRAWAL_RESERVE | WITHDRAWAL_PAID | WITHDRAWAL_RELEASE | REVERSAL_REFUND | CHARGEBACK_DEBT | ADMIN_EARLY_RELEASE
  gross_cents INTEGER NOT NULL DEFAULT 0,
  site_fee_cents INTEGER NOT NULL DEFAULT 0,
  provider_fee_cents INTEGER NOT NULL DEFAULT 0,
  partner_delta_cents INTEGER NOT NULL DEFAULT 0, -- positif = crédit partenaire, négatif = débit/réserve/litige
  rule_snapshot_json JSONB,
  release_at TIMESTAMPTZ,
  released BOOLEAN NOT NULL DEFAULT FALSE,
  released_at TIMESTAMPTZ,
  discrepancy_flag BOOLEAN NOT NULL DEFAULT FALSE,
  discrepancy_note TEXT,
  actor TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ledger_partner ON himara_partner_ledger_entries(partner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_order ON himara_partner_ledger_entries(order_id);

CREATE TABLE IF NOT EXISTS himara_partner_withdrawals (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT UNIQUE,
  partner_id TEXT NOT NULL,
  partner_name TEXT NOT NULL,
  partner_email TEXT,
  payout_account_id TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  masked_destination TEXT NOT NULL,
  requested_cents INTEGER NOT NULL,
  payout_fee_cents INTEGER NOT NULL DEFAULT 0,
  net_payout_cents INTEGER NOT NULL,
  mode_used TEXT NOT NULL, -- auto | semi_auto | manual
  status TEXT NOT NULL, -- En attente validation admin | En cours | Payé | Refusé | À vérifier | Information demandée
  psp_transfer_ref TEXT,
  psp_raw_status TEXT,
  admin_note TEXT,
  requested_info_note TEXT,
  fraud_flags_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_withdrawals_partner ON himara_partner_withdrawals(partner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON himara_partner_withdrawals(status);

CREATE TABLE IF NOT EXISTS himara_reconciliation_runs (
  id TEXT PRIMARY KEY,
  run_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor TEXT NOT NULL,
  orders_checked INTEGER NOT NULL DEFAULT 0,
  discrepancies_count INTEGER NOT NULL DEFAULT 0,
  ledger_total_gross_cents BIGINT NOT NULL DEFAULT 0,
  ledger_total_site_cents BIGINT NOT NULL DEFAULT 0,
  ledger_total_provider_cents BIGINT NOT NULL DEFAULT 0,
  ledger_total_partner_cents BIGINT NOT NULL DEFAULT 0,
  report_json JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS himara_public_sites (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  tagline TEXT,
  template_id TEXT,
  category TEXT,
  owner_name TEXT,
  owner_email TEXT,
  owner_account_id TEXT,
  primary_color TEXT,
  accent_color TEXT,
  hero_image_url TEXT,
  sections_json JSONB NOT NULL,
  contact_email TEXT,
  contact_phone TEXT,
  status TEXT NOT NULL DEFAULT 'Publié',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_public_sites_slug ON himara_public_sites(slug);

CREATE TABLE IF NOT EXISTS himara_user_sessions (
  session_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  user_agent TEXT,
  ip_prefix TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_account ON himara_user_sessions(account_id);

CREATE TABLE IF NOT EXISTS himara_error_groups (
  signature TEXT PRIMARY KEY,
  source TEXT NOT NULL, -- client | server
  name TEXT NOT NULL,
  message TEXT NOT NULL,
  route_path TEXT,
  status_code INTEGER,
  occurrences INTEGER NOT NULL DEFAULT 1,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sample_stack TEXT,
  resolved BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS himara_user_feedback (
  id TEXT PRIMARY KEY,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  route_path TEXT,
  actor_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS himara_client_appreciations (
  id TEXT PRIMARY KEY,
  branch TEXT,
  item_id TEXT,
  item_title TEXT,
  author_name TEXT NOT NULL,
  author_city TEXT,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  appreciation_tag TEXT NOT NULL,
  comment TEXT NOT NULL,
  verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  moderated_status TEXT NOT NULL DEFAULT 'Publié',
  admin_reply TEXT,
  admin_reply_at TIMESTAMPTZ,
  admin_reply_author TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_client_appreciations_branch ON himara_client_appreciations(branch, created_at DESC);

-- ROLLBACK (référence documentée, à exécuter uniquement si retour arrière souhaité)
-- DROP TABLE IF EXISTS himara_client_appreciations;
-- DROP TABLE IF EXISTS himara_user_feedback;
-- DROP TABLE IF EXISTS himara_error_groups;
-- DROP TABLE IF EXISTS himara_user_sessions;
-- DROP TABLE IF EXISTS himara_public_sites;
-- DROP TABLE IF EXISTS himara_reconciliation_runs;
-- DROP TABLE IF EXISTS himara_partner_withdrawals;
-- DROP TABLE IF EXISTS himara_partner_ledger_entries;
-- DROP TABLE IF EXISTS himara_partner_payout_accounts;
-- DROP TABLE IF EXISTS himara_commission_audit;
-- DROP TABLE IF EXISTS himara_partner_finance_config;
