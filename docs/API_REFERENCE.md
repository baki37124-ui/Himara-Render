# Référence API REST — Himara Boutique & Himara Render (Production 24/7)

Toutes les routes ci-dessous sont servies par le backend autonome (`server.ts` / `dist-server/server.mjs`) en HTTPS.

## Authentification & En-têtes
- **Session Administrateur Souverain (2FA)** : `Authorization: Bearer <adminSessionToken>` (ou cookie HttpOnly `himara_admin_session`)
- **Session Membre / Client** : `x-himara-member-token: <memberSessionToken>` (ou cookie HttpOnly `himara_member_session`)
- **Protection CORS** : configurée via `CORS_ALLOWED_ORIGINS` (`https://localhost`, `capacitor://localhost`, domaine de production)

---

## 1. Santé, Statut & Configuration Publique
- `GET /api/health` — Vérification santé serveur & connectivité PostgreSQL (utilisé par Render HEALTHCHECK, Cloudflare & heartbeat client/APK)
- `GET /api/status` — Statut public 24/7 (uptime, base de données, fournisseurs de paiement)
- `GET /api/config/public` — Design, système et configuration Firebase publique optionnelle
- `GET /api/render/public-config` — Offres, domaines et options publiques Himara Render
- `GET /api/weather?lat=...&lon=...` — Proxy météo sécurisé côté serveur

## 2. Comptes Membres & Espace Client Render Indépendant
- `POST /api/accounts/register` — Inscription compte Membre (statut initial `En attente`)
- `POST /api/accounts/login` — Connexion compte Membre -> retourne `token` + `account`
- `POST /api/accounts/logout` — Déconnexion sécurisée
- `GET /api/accounts/me` — Session membre courante
- `GET /api/render/client/public-health` — Statut mode client autonome hors Firebase
- `GET /api/render/client/bundle` — Coffre client isolé (sites, domaines, e-mails, commandes, tickets)
- `PUT /api/render/client/profile` — Mise à jour profil privé client en PostgreSQL/JSON
- `POST /api/render/client/tickets` — Ouverture d’un ticket client relié à Mr Kwiti Assistance clientèle

## 3. Catalogue, Paiements & Reçus QR
- `GET /api/catalog` — Articles, boutiques vendeurs et offres d’emploi
- `POST /api/catalog/item` | `POST /api/catalog/shop` | `POST /api/catalog/job` — Publication gouvernée avec validation conformité
- `GET /api/payments/status` — Statut des passerelles (Stripe, PayPal, Mobile Money)
- `POST /api/payments/create-session` — Création session de paiement ou commande transfert
- `POST /api/payments/confirm-transfer` — Soumission référence SMS/banque Mobile Money
- `GET /api/orders/:id/receipt?token=...` — Reçu officiel en ligne avec Code QR vérifiable
- `GET /api/receipts/verify` — Vérification cryptographique publique des reçus QR

## 4. IA Multi-Fournisseurs & Mr Kwiti (3 IA)
- `GET /api/ai/health` — Fournisseurs IA détectés (`gemini`, `openrouter`, `openai`, `groq`, `custom`), modèle actif et quotas
- `GET /api/ai/knowledge` — Base de connaissance plateforme Himara
- `POST /api/kwiti/route` — Routage automatique intelligent entre les 3 IA Mr Kwiti
- `POST /api/kwiti/messagerie` — **Mr Kwiti Messagerie (HIMARA COMMUNICATION AI)**
- `POST /api/kwiti/support` — **Mr Kwiti Assistance clientèle (HIMARA CUSTOMER CARE AI)**
- `POST /api/kwiti/innovation` — **Mr Kwiti Innovation (HIMARA WEBMASTER AI)** (avec import fichiers ZIP/PDF/Word/Images)
- `POST /api/ai/agent` — Studio Multi-IA (King, Wonder, Boss)
- `POST /api/ai/create-shop` — Générateur IA de boutique en ligne

## 5. Opérations Autonomes : Communication AI, Webmaster AI & CRM
### Communication AI (Mr Kwiti Messagerie)
- `POST /api/comms/inbox` — Réception de messages entrants (`web`, `email`, `whatsapp`, `sms`), classification priorité + brouillon IA automatique
- `GET /api/comms/dashboard` *(Admin)* — File de validation humaine & statistiques canaux
- `POST /api/comms/inbox/:id/approve-send` *(Admin)* — Validation humaine obligatoire avant expédition réelle (Resend Email / WhatsApp Business Cloud API v20)
- `POST /api/comms/inbox/:id/reject` *(Admin)* — Rejet d’un brouillon
- `GET /api/webhooks/whatsapp` & `POST /api/webhooks/whatsapp` — Webhook officiel Meta WhatsApp Cloud API (vérification `WHATSAPP_VERIFY_TOKEN` et signature HMAC `WHATSAPP_APP_SECRET`)

### Webmaster AI (Mr Kwiti Innovation)
- `GET /api/webmaster/dashboard` *(Admin)* — État des sites surveillés & projets web
- `POST /api/webmaster/sites` *(Admin)* — Enregistrement d’un site (validation SSRF anti-IP privées/locales)
- `POST /api/webmaster/sites/:id/check` *(Admin)* — Audit réel HTTP status, latence, certificat TLS/SSL, balise SEO `<title>` et liens internes cassés + plan d’action IA
- `POST /api/webmaster/projects` *(Admin)* — Suivi d’avancement et validation humaine sur projets web clients

### Customer Care AI / CRM (Mr Kwiti Assistance clientèle)
- `POST /api/crm/tickets` — Ouverture d’un ticket CRM multicanal avec création auto fiche client, 1re réponse IA, détection escalade financière/litige
- `POST /api/crm/tickets/:id/rate` — Notation CSAT (1 à 5 étoiles)
- `GET /api/crm/dashboard` *(Admin)* — KPIs CRM (CSAT moyen, SLA 1re réponse, escalades)
- `POST /api/crm/tickets/:id/reply` *(Admin)* — Réponse humaine et clôture/résolution

## 6. Administration, Fournisseur IA & Stockage Cloudflare R2
- `POST /api/admin/auth/login` | `POST /api/admin/auth/claim` — Authentification Admin 2FA
- `GET /api/admin/ai-provider` & `POST /api/admin/ai-provider` *(Admin)* — Bascule dynamique (`auto | gemini | openrouter | openai | groq | custom`) + suivi quotas/coûts
- `POST /api/storage/upload` *(Admin ou Membre)* — Stockage binaire vers Cloudflare R2 / S3 (SigV4) ou disque serveur `.data/uploads`
- `GET /api/storage/objects/:key` — Téléchargement sécurisé sans traversée de chemin
