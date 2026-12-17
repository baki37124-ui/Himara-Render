# Himara Render — l’Okapi du monde

Infrastructure numérique complète (**Himara Render**, **Himara App’s**, **Himara Kiosque**, **Himara Événement**, **Himara Emplois**) avec serveur Node.js/Express (`server.ts`, `server/`), interface React/Vite (`src/`), persistance PostgreSQL + fichiers (`DATA_DIR`), assistants IA côté serveur (`Mr Kwiti`, `King`, `Wonder`, `Boss`), paiements sécurisés avec idempotence, comptabilité partenaire double entrée (7 % Événement / 15 % App's & Kiosque), reçus PDF/QR cryptographiques, création libre de sites (`/#sites/<slug>`), outils RGPD, mode PWA installable (`/manifest.webmanifest`, `/sw.js`) et compilation Android Capacitor (APK de test + AAB signé Google Play Store).

---

## 1. Structure du projet (à la racine)

- `package.json` & `package-lock.json` (**npm**, Node.js `22.x`)
- `vite.config.ts` & `index.html`
- `server.ts` & `server/` (serveur Express production, `partnerFinanceEngine.ts`, middleware SSR SEO, sécurité, backups chiffrés, paiements, IA, webhooks)
- `src/` (application React TypeScript, `src/i18n/` FR/EN/ZH, `src/hooks/usePWAInstall.ts`)
- `public/manifest.webmanifest`, `public/sw.js` & `public/icons/` (PWA + icônes)
- `migrations/` (`001_himara_production_schema.sql`, `002_himara_truth_reviews_tickets.sql`, `003_himara_partner_ledger_finishes.sql`)
- `capacitor.config.json` & `assets/android-icons/`
- `.github/workflows/build-apk.yml` (compilation automatique APK + AAB signé)
- `.env.example`, `render.yaml`, `Dockerfile`, `.gitignore`

---

## 2. Déploiement sur Render (Web Service + Domaine personnalisé HTTPS)

### Commandes Render
Dans le tableau de bord Render (**Web Service** · Runtime **Node**) :

- **Build Command** :
  ```bash
  npm install && npm run build
  ```
- **Start Command** :
  ```bash
  npm start
  ```
- **Health Check Path** : `/api/health`
- **Version Node** : `22.x` (définie dans `package.json` et `.node-version`).

### Domaine personnalisé, redirections `www -> apex` & checklist HTTPS (Render)
1. Dans Render (**Settings > Custom Domains**), ajoutez **les deux** entrées : votre domaine apex (ex. `himararender.com`) **et** `www.himararender.com`.
2. Chez votre registraire DNS :
   - Pour l'apex (`@`) : ajoutez l'enregistrement `A` (IP Render indiquée) ou `ALIAS`/`ANAME` vers `<votre-service>.onrender.com`.
   - Pour `www` : ajoutez un `CNAME` pointant vers `<votre-service>.onrender.com`.
   - Désactivez tout proxy tiers incompatible pendant l'émission du certificat, puis vérifiez `dig` / propagation DNS.
3. Dans Render, cliquez sur **Verify** et attendez le statut **Certificate Issued (HTTPS/TLS Let's Encrypt)**.
4. Renseignez les variables d'environnement sur Render :
   - `SITE_URL="https://himararender.com"` (sans slash final, domaine canonique HTTPS)
   - `APP_URL="https://himararender.com"`
   - `FORCE_WWW="non-www"` (redirige automatiquement en **301** `https://www.himararender.com/*` vers `https://himararender.com/*` et force HTTPS en production derrière le proxy Render)
   - `HIMARA_PAYOUT_ENC_KEY` (clé secrète dédiée au chiffrement AES-256-GCM des comptes bancaires/Mobile Money partenaires).
5. Checklist de vérification post-déploiement :
   - `curl -I http://www.himararender.com` -> redirection HTTPS / 301 vers `https://himararender.com/`.
   - `curl -I https://himararender.com/api/health` -> HTTP `200`, en-têtes `Strict-Transport-Security` et `X-Content-Type-Options: nosniff`.
   - `https://himararender.com/sitemap.xml` & `robots.txt` -> URLs canoniques alignées sur `SITE_URL`.

---

## 3. Variables d’environnement essentielles (`.env.example`)

Consultez `.env.example` pour la liste intégrale. Aucune clé secrète ni mot de passe ne doit être committé dans le dépôt.

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `NODE_ENV` | Oui (prod) | Définir à `production` |
| `APP_ENV` | Oui (prod) | `production` ou `test` (`test` affiche le bandeau MODE TEST, désactive les vrais mails et active le bac à sable) |
| `SITE_NAME` | Recommandé | Nom global de la plateforme (`Himara Render` par défaut) |
| `SITE_URL` / `APP_URL` | Recommandé | URL HTTPS canonique du site (utilisée pour SSR, `sitemap.xml`, `robots.txt` et keepalive) |
| `FORCE_WWW` | Optionnel | `none` \| `www` \| `non-www` (redirection 301 canonique) |
| `PORT` | Non | Port HTTP d’écoute (`3000` par défaut, injecté par Render) |
| `DATA_DIR` | Recommandé | Dossier des données locales (`./.data` par défaut) |
| `DATABASE_URL` | Recommandé | URL PostgreSQL (Render PostgreSQL, Supabase, Neon) |
| `ADMIN_PASSCODE` | Recommandé | Mot de passe Administrateur pour l’initialisation 2FA |
| `HIMARA_ADMIN_2FA_PIN` | Optionnel | Code PIN 2FA serveur (min. 6 caractères) |
| `ADMIN_EMAIL` | Optionnel | E-mail Administrateur autorisé (`himaragroup01@gmail.com` par défaut) |
| `ADMIN_API_TOKEN` | Optionnel | Jeton Bearer pour interroger `GET /api/admin/stats` (monitoring externe) |
| `HIMARA_BACKUP_SECRET` | Recommandé | Clé de chiffrement AES-256-GCM des sauvegardes automatiques (14 jours) |
| `HIMARA_ORDER_HMAC_SECRET` | Recommandé | Secret de signature HMAC des reçus, QR billets et liens temporaires de téléchargement |
| `GEMINI_API_KEY` / `OPENROUTER_API_KEY` | Oui (IA) | Clés API IA côté serveur uniquement (`AI_PROVIDER`, quotas configurables) |
| `RESEND_API_KEY` / `BREVO_API_KEY` / `SMTP_*` | Optionnel | Envoi des alertes, codes de vérification e-mail et confirmations de contact |
| `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` | Optionnel | Balises `<meta>` injectées automatiquement sur la page HTML SSR |
| `ANALYTICS_PROVIDER` | Optionnel | `none` \| `plausible` \| `umami` \| `ga4` (analytics internes actifs uniquement après consentement cookie) |
| `STRIPE_*` / `PAYPAL_*` / `CINETPAY_*` / `FLUTTERWAVE_*` | Optionnel | Passerelles de paiement vérifiées serveur |

---

## 4. Configuration E-mail transactionnel (SPF, DKIM, DMARC)

Pour garantir la délivrabilité des codes de vérification (`POST /api/accounts/resend-verify`), réinitialisations de mot de passe, alertes sécurité et confirmations de contact (`/api/contact`) :
1. Renseignez `RESEND_API_KEY` (ou `BREVO_API_KEY`, ou `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`).
2. Vérifiez votre domaine d'envoi dans Resend ou Brevo et ajoutez dans votre zone DNS :
   - **SPF** (`TXT` à la racine) incluant `include:resend.com` (ou celui de votre fournisseur)
   - **DKIM** (`TXT` / `CNAME` fournis par votre fournisseur)
   - **DMARC** (`TXT` sur `_dmarc.votre-domaine.com` : `v=DMARC1; p=quarantine; rua=mailto:himaragroup01@gmail.com`)
3. Définissez `MAIL_FROM="Himara Render <no-reply@votre-domaine.com>"`.

---

## 5. SEO, Google Search Console & Bing Webmaster

Le serveur génère dynamiquement en SSR (`/server/productionMiddleware.ts`) :
- Balises `<title>`, `<meta name="description">`, OpenGraph (`og:*`), Twitter Cards, `<link rel="canonical">` et JSON-LD (`Organization`, `WebSite`, `Product`/`Book`/`Event`, `JobPosting`, `BreadcrumbList`).
- Pages privées marquées `noindex, nofollow` (`/admin`, `/edifice-prive-himara`, `/checkout`, `/panier`, `/compte`).
- Fichiers `/robots.txt` et `/sitemap.xml` dynamiques (toutes les pages publiques, branches, produits publiés, vitrines `/vendeur/:slug` et offres `/offre/:id`).
- Pages publiques dédiées : `/a-propos`, `/faq`, `/plan-du-site`, `/statut`, `/contact`.

### Validation moteurs de recherche
1. Ajoutez le code fourni par Google Search Console dans `GOOGLE_SITE_VERIFICATION` (sans `<meta>` complet, uniquement l'attribut `content`).
2. Faites de même avec `BING_SITE_VERIFICATION`.
3. Redémarrez le serveur, puis soumettez `https://<votre-domaine>/sitemap.xml` dans Google Search Console et Bing Webmaster Tools.

---

## 6. Premier lancement & Administration 2FA (`#edifice-prive-himara`)

1. Définissez `ADMIN_PASSCODE` et optionnellement `ADMIN_EMAIL` (sinon `himaragroup01@gmail.com`).
2. Accédez à `#edifice-prive-himara` (l’interface publique ne pointe jamais vers l’administration).
3. Saisissez l’e-mail autorisé, le Facteur 1 (`ADMIN_PASSCODE`) et votre **Code PIN 2FA** (Facteur 2).
4. Depuis le panneau **Réglages Manuels**, vous disposez du contrôle total :
   - **Système** : langues actives (`FR` / `EN` / `ZH`), mentions légales (`companyInfo`), éditeur inline de FAQ.
   - **Paiements & Ops** : ouverture/suspension des passerelles, taux `CDF/USD` officiel, contrôle anti-doublon des billets QR (`POST /api/tickets/checkin`), remboursements (`POST /api/admin/orders/:id/refund`), validation des retraits vendeurs.
   - **Audit Médias**, **Avis & Signalements** et **Analytics & Stats** (avec exports CSV commandes/vendeurs/stats).

---

## 7. Sauvegardes chiffrées (AES-256-GCM · Rétention 14 jours) & Restauration

- Le serveur crée automatiquement une sauvegarde chiffrée AES-256-GCM toutes les 24 h (et conserve les **14 dernières** dans `DATA_DIR/backups/`).
- Depuis **Réglages Admin > Sauvegardes & Sécurité**, vous pouvez :
  - Créer une sauvegarde immédiate ;
  - Vérifier l'intégrité cryptographique SHA-256 d'une archive ;
  - Télécharger l'archive chiffrée (`.enc.json`) via `GET /api/admin/backups/:id/download` ;
  - Restaurer intégralement l'état serveur depuis une archive vérifiée.
- Les schémas PostgreSQL correspondants sont versionnés dans `/migrations/001_himara_production_schema.sql`, `/migrations/002_himara_truth_reviews_tickets.sql` et `/migrations/003_himara_partner_ledger_finishes.sql`.

---

## 8. Application Android (Capacitor 8 : APK & AAB Google Play)

Le projet intègre **Capacitor 8**, les icônes Android officielles (`assets/android-icons/`), le mode **HTTPS uniquement** (`cleartext: false`, `network_security_config.xml`) et `.github/workflows/build-apk.yml` (Node 22 + Java 21) :
1. Dans GitHub **Settings > Secrets and variables > Actions > Variables**, définissez `SERVER_URL` (`https://...`).
2. Pour générer le bundle `.aab` Google Play, ajoutez les 4 secrets : `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
3. Lancez le workflow **Build Android APK & Signed AAB** pour récupérer les artefacts `.apk` et `.aab`.

---

## 9. Démarrage rapide en local

```bash
cp .env.example .env
# Renseignez au minimum GEMINI_API_KEY et ADMIN_PASSCODE dans .env
npm install
npm run build
npm start
```
