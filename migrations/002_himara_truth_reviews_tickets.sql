-- ============================================================================
-- HIMARA RENDER — MIGRATION VERSIONNÉE v2.0 (UP / ROLLBACK DOCUMENTÉ)
-- Tables : Contrôle QR anti-doublon, Contact anti-spam, Avis vérifiés,
--          Idempotence paiements, Analytiques & Registre des migrations
-- ============================================================================

-- 1. Registre des migrations appliquées (traçabilité + sauvegarde pré-migration)
CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Contrôle d'accès QR unique (Himara Événement — anti-doublon HTTP 409)
CREATE TABLE IF NOT EXISTS event_ticket_checkins (
  ticket_code TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  item_id TEXT NOT NULL DEFAULT '',
  holder_name TEXT NOT NULL DEFAULT '',
  scanned_by TEXT NOT NULL DEFAULT '',
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ticket_checkins_order ON event_ticket_checkins (order_id);

-- 3. Messages du formulaire de contact public (anti-spam & traçabilité SUPPORT_EMAIL)
CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL DEFAULT '',
  sender_phone TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  ip_hash TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'nouveau' CHECK (status IN ('nouveau', 'lu', 'repondu', 'archive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON contact_messages (created_at DESC);

-- 4. Avis authentiques & modération (acheteurs vérifiés uniquement)
CREATE TABLE IF NOT EXISTS product_reviews_audit (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  reviewer_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  seller_reply TEXT NOT NULL DEFAULT '',
  moderated_status TEXT NOT NULL DEFAULT 'Approuvé' CHECK (moderated_status IN ('Approuvé', 'Masqué', 'Signalé')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (item_id, order_id)
);

-- 5. Clés d'idempotence paiement (protection anti-rejeu / double paiement)
CREATE TABLE IF NOT EXISTS order_idempotency (
  idempotency_key TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Analytiques respectueux de la vie privée (sans données personnelles)
CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL CHECK (event_type IN ('pageview', 'product_view', 'add_to_cart', 'checkout_start', 'order_paid')),
  route_path TEXT NOT NULL DEFAULT '/',
  item_id TEXT NOT NULL DEFAULT '',
  referrer_host TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events (created_at DESC);

INSERT INTO schema_migrations (version, description)
VALUES ('002_himara_truth_reviews_tickets', 'Check-in QR unique, contact anti-spam, avis vérifiés, idempotence, analytiques')
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- ROLLBACK (DOWN) — À exécuter manuellement uniquement en cas de retour arrière
-- DROP TABLE IF EXISTS analytics_events;
-- DROP TABLE IF EXISTS order_idempotency;
-- DROP TABLE IF EXISTS product_reviews_audit;
-- DROP TABLE IF EXISTS contact_messages;
-- DROP TABLE IF EXISTS event_ticket_checkins;
-- DELETE FROM schema_migrations WHERE version = '002_himara_truth_reviews_tickets';
-- ============================================================================
