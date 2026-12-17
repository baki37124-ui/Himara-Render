-- ============================================================================
-- HIMARA RENDER & HIMARA BOUTIQUE — SCHÉMA POSTGRESQL DE PRODUCTION (v1.0)
-- Compatible Render PostgreSQL, Supabase PostgreSQL, Neon & PostgreSQL 15+
-- Exécution idempotente (CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS)
-- ============================================================================

-- 1. Stockage KV miroir haute résilience (rétrocompatibilité complète .data -> SQL)
CREATE TABLE IF NOT EXISTS himara_kv_store (
  file_key TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Journalisation des quotas, tokens et coûts IA (Gemini / OpenRouter / OpenAI / Groq / Custom)
CREATE TABLE IF NOT EXISTS ai_usage_ledger (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  agent_name TEXT NOT NULL,
  route_name TEXT NOT NULL,
  prompt_chars INTEGER NOT NULL DEFAULT 0,
  completion_chars INTEGER NOT NULL DEFAULT 0,
  estimated_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(12, 6) NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok'
);
CREATE INDEX IF NOT EXISTS idx_ai_usage_date ON ai_usage_ledger (usage_date DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_provider ON ai_usage_ledger (provider, usage_date DESC);

-- 3. Mr Kwiti Messagerie — HIMARA COMMUNICATION AI (E-mails & WhatsApp centralisés + Validation humaine)
CREATE TABLE IF NOT EXISTS comms_messages (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp', 'web', 'sms')),
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  sender_name TEXT NOT NULL DEFAULT '',
  sender_contact TEXT NOT NULL DEFAULT '',
  recipient_contact TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'information',
  priority TEXT NOT NULL DEFAULT 'normale' CHECK (priority IN ('basse', 'normale', 'haute', 'urgente')),
  language TEXT NOT NULL DEFAULT 'fr',
  ai_draft TEXT NOT NULL DEFAULT '',
  ai_model TEXT NOT NULL DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'brouillon_ia'
    CHECK (approval_status IN ('recu', 'brouillon_ia', 'en_attente_validation', 'approuve_envoye', 'rejete')),
  approved_by TEXT NOT NULL DEFAULT '',
  approved_at TIMESTAMPTZ,
  external_message_id TEXT NOT NULL DEFAULT '',
  follow_up_at TIMESTAMPTZ,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_comms_messages_status ON comms_messages (approval_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comms_messages_channel ON comms_messages (channel, created_at DESC);

-- 4. Mr Kwiti Innovation — HIMARA WEBMASTER AI (Sites connectés & Projets Web)
CREATE TABLE IF NOT EXISTS webmaster_sites (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'web' CHECK (platform IN ('himara_render', 'wordpress', 'cloudflare', 'web', 'api')),
  owner_name TEXT NOT NULL DEFAULT '',
  owner_email TEXT NOT NULL DEFAULT '',
  wordpress_api_url TEXT NOT NULL DEFAULT '',
  last_status_code INTEGER,
  last_latency_ms INTEGER,
  ssl_valid BOOLEAN,
  broken_links_count INTEGER NOT NULL DEFAULT 0,
  last_checked_at TIMESTAMPTZ,
  health_state TEXT NOT NULL DEFAULT 'inconnu' CHECK (health_state IN ('sain', 'degrade', 'hors_ligne', 'inconnu')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webmaster_projects (
  id TEXT PRIMARY KEY,
  client_name TEXT NOT NULL,
  client_contact TEXT NOT NULL DEFAULT '',
  project_name TEXT NOT NULL,
  domain_name TEXT NOT NULL DEFAULT '',
  specifications TEXT NOT NULL DEFAULT '',
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct >= 0 AND progress_pct <= 100),
  status TEXT NOT NULL DEFAULT 'en_cours' CHECK (status IN ('cadrage', 'en_cours', 'recette', 'en_ligne', 'maintenance', 'suspendu')),
  incidents_notes TEXT NOT NULL DEFAULT '',
  interventions_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  due_date TEXT NOT NULL DEFAULT '',
  pending_human_approval BOOLEAN NOT NULL DEFAULT FALSE,
  approval_action_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webmaster_checks (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES webmaster_sites(id) ON DELETE CASCADE,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  http_status INTEGER,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  ssl_ok BOOLEAN NOT NULL DEFAULT FALSE,
  seo_title TEXT NOT NULL DEFAULT '',
  broken_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_webmaster_checks_site ON webmaster_checks (site_id, checked_at DESC);

-- 5. Mr Kwiti Assistance clientèle — HIMARA CUSTOMER CARE AI (CRM & Tickets multicanaux)
CREATE TABLE IF NOT EXISTS crm_customers (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  preferred_channel TEXT NOT NULL DEFAULT 'web',
  language TEXT NOT NULL DEFAULT 'Français',
  loyalty_tier TEXT NOT NULL DEFAULT 'standard',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crm_tickets (
  id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES crm_customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_contact TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'web',
  category TEXT NOT NULL DEFAULT 'assistance',
  priority TEXT NOT NULL DEFAULT 'normale' CHECK (priority IN ('basse', 'normale', 'haute', 'urgente')),
  status TEXT NOT NULL DEFAULT 'ouvert' CHECK (status IN ('ouvert', 'ia_repondu', 'escalade_humain', 'resolu', 'ferme')),
  subject TEXT NOT NULL,
  messages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_summary TEXT NOT NULL DEFAULT '',
  escalation_reason TEXT NOT NULL DEFAULT '',
  assigned_to TEXT NOT NULL DEFAULT '',
  csat_score INTEGER CHECK (csat_score IS NULL OR (csat_score >= 1 AND csat_score <= 5)),
  first_response_ms INTEGER,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_crm_tickets_status ON crm_tickets (status, created_at DESC);

-- 6. Espace Client Himara Render indépendant (fonctionne avec ou sans Firebase/AI Studio)
CREATE TABLE IF NOT EXISTS render_client_workspaces (
  account_id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL,
  bundle_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Stockage fichiers / médias (Cloudflare R2 / S3 ou stockage local serveur)
CREATE TABLE IF NOT EXISTS storage_objects (
  object_key TEXT PRIMARY KEY,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'local' CHECK (provider IN ('r2', 's3', 'local')),
  public_url TEXT NOT NULL,
  uploaded_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
