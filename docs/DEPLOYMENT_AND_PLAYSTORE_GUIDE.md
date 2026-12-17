# Guide Complet de Déploiement 24/7, Connexion APK & Publication Google Play Store

## 1. Prérequis externes à préparer
1. **Dépôt GitHub** contenant ce projet à la racine.
2. **Base de données PostgreSQL managée** : Render PostgreSQL (inclus via `render.yaml`) ou Supabase PostgreSQL.
3. **Hébergement Backend 24/7** : Render Web Service (`render.yaml` + `Dockerfile`).
4. *(Optionnel recommandé)* **Cloudflare Workers + R2** : pour le proxy Edge mondial (`wrangler.toml` / `cloudflare/worker-proxy.ts`) et le stockage persistant des fichiers téléversés.
5. **Clés API Serveur uniquement** : au moins une clé IA (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY` ou `GROQ_API_KEY`).

---

## 2. Déploiement du Backend sur Render (avec PostgreSQL)
1. Connectez votre dépôt GitHub sur [dashboard.render.com](https://dashboard.render.com) -> **New +** -> **Blueprint**.
2. Sélectionnez ce dépôt : Render lit automatiquement `/render.yaml`, crée la base `himara-postgres` et le service Web `himara-boutique`.
3. Dans **Environment**, renseignez les variables secrètes (voir `.env.example`) :
   - `APP_URL` : votre URL HTTPS finale (ex: `https://himara-boutique.onrender.com`)
   - `ADMIN_INITIAL_EMAIL` : `himaragroup01@gmail.com`
   - `ADMIN_INITIAL_PASSWORD` & `ADMIN_2FA_PIN` : mot de passe fort + code PIN 2FA
   - `GEMINI_API_KEY` et/ou `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`
   - `CORS_ALLOWED_ORIGINS` : `https://localhost,capacitor://localhost,https://himara-boutique.onrender.com`
   - *(Optionnel e-mail/WhatsApp)* : `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`
   - *(Optionnel R2)* : `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL`
4. Render lance `npm install && npm run build` puis démarre `npm start` (`node dist-server/server.mjs`).
5. Le schéma SQL `/migrations/001_himara_production_schema.sql` s’applique automatiquement au démarrage dès que `DATABASE_URL` est connecté.
6. Vérifiez que `https://VOTRE-URL/api/health` retourne `{"ok":true,"postgresConnected":true}`.

---

## 3. Proxy Cloudflare Workers & Stockage R2 (Optionnel)
1. Installez Wrangler (`npm i -g wrangler`) et connectez-vous (`wrangler login`).
2. Créez le bucket R2 : `wrangler r2 bucket create himara-boutique-media`.
3. Définissez le secret d’origine : `wrangler secret put ORIGIN_API_URL` -> entrez `https://himara-boutique.onrender.com`.
4. Déployez : `wrangler deploy` (utilise `/wrangler.toml` et `/cloudflare/worker-proxy.ts`).

---

## 4. Connexion Permanente de l’APK Android au Serveur
Deux modes fonctionnent en production :
1. **À la compilation GitHub Actions (recommandé)** :
   - Dans GitHub -> **Settings** -> **Secrets and variables** -> **Actions** -> **Variables** (ou **Secrets**), créez `SERVER_URL` = `https://himara-boutique.onrender.com` (HTTPS strict obligatoire).
   - Le workflow `.github/workflows/build-apk.yml` injecte `VITE_API_BASE_URL` dans `npm run build` et configure Capacitor en HTTPS sans clé secrète embarquée.
2. **En runtime sans recompiler l’APK** :
   - Ouvrez le pied de page -> **Compte & Permanence** -> **Serveur API HTTPS (APK / 24/7)** (ou cliquez sur **Adresse serveur HTTPS** sur la bannière de reconnexion) pour saisir votre URL `https://...` et tester `/api/health`.

---

## 5. Génération Keystore, APK & Bundle AAB Signé Play Store
1. Sur votre ordinateur (avec Java JDK 21 installé), générez votre clé de signature privée :
   ```bash
   keytool -genkey -v -keystore himara-release.jks -alias himara_key -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Encodez le fichier en Base64 sans retours à la ligne :
   - Linux/macOS : `base64 -w 0 himara-release.jks`
   - Windows PowerShell : `[Convert]::ToBase64String([IO.File]::ReadAllBytes("himara-release.jks"))`
3. Dans GitHub -> **Settings** -> **Secrets and variables** -> **Actions**, ajoutez 4 secrets :
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS` (`himara_key`)
   - `ANDROID_KEY_PASSWORD`
4. Lancez l’onglet **Actions** -> **Build Android APK & Signed AAB** -> **Run workflow**.
5. Téléchargez les 2 artefacts générés :
   - `himara-boutique-apk-test` (`.apk` installable directement sur téléphone Android)
   - `himara-boutique-aab-playstore` (`.aab` signé prêt pour Google Play Console)

---

## 6. Publication Google Play Console & Maintenance 24/7
1. Sur [play.google.com/console](https://play.google.com/console), créez l’application **Himara Boutique** (`com.himara.boutique`).
2. Renseignez l’URL de la politique de confidentialité : `https://VOTRE-URL/#legal/confidentialite`.
3. Dans **Sécurité des données (Data Safety)** : déclarez la collecte chiffrée HTTPS pour compte/commandes/support, zéro partage publicitaire tiers, suppression sur demande (`himaragroup01@gmail.com`).
4. Importez le fichier `.aab` dans **Test interne** puis **Production**.
5. **Maintenance 24/7** :
   - Activez un moniteur externe gratuit (UptimeRobot / BetterStack) sur `https://VOTRE-URL/api/health` toutes les 5 minutes (évite la mise en veille sur plan gratuit).
   - Consultez régulièrement le **Centre Opérationnel Mr Kwiti** dans le Centre d’aide (onglets Messagerie, Innovation Webmaster, Assistance CRM, Fournisseur IA & Quotas).
   - Changez de fournisseur IA à chaud (`auto | gemini | openrouter | openai | groq | custom`) sans recompiler ni redéployer l’APK.
