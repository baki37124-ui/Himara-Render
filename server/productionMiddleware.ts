import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import type pg from 'pg';

export interface ProductionContext {
  dataDir: string;
  pgPool: pg.Pool | null;
  writeManagedFile: (filePath: string, content: string, kvKey?: string, mode?: number) => void;
  getOrderHmacSecret: () => string;
  authorizedAdminEmail: string;
}

export function getSiteName(): string {
  return (process.env.SITE_NAME || 'Himara Render').trim() || 'Himara Render';
}

export function getAppEnv(): 'production' | 'test' {
  return (process.env.APP_ENV || 'production').trim().toLowerCase() === 'test'
    ? 'test'
    : 'production';
}

export function getSupportEmail(fallback: string): string {
  return (process.env.SUPPORT_EMAIL || '').trim() || fallback;
}

export function getMailFrom(): string {
  const configured = (process.env.MAIL_FROM || process.env.RESEND_FROM_EMAIL || '').trim();
  return configured || `${getSiteName()} <onboarding@resend.dev>`;
}

export function getForceWwwMode(): 'none' | 'www' | 'non-www' {
  const raw = (process.env.FORCE_WWW || 'none').trim().toLowerCase();
  if (raw === 'www') return 'www';
  if (raw === 'non-www' || raw === 'apex' || raw === 'false') return raw === 'false' ? 'none' : 'non-www';
  return 'none';
}

export function resolveSiteUrl(req?: express.Request): string {
  const envUrl = (
    process.env.SITE_URL ||
    process.env.APP_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  if (req) {
    const xfProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .split(',')[0]
      .trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
      .split(',')[0]
      .trim();
    return `${xfProto}://${host}`;
  }
  return 'http://localhost:3000';
}

// ============================================================================
// 1. REDIRECTIONS 301 (HTTPS, DOMAINE OFFICIEL, WWW, ANCIENS LIENS /boutique)
// ============================================================================

export function createCanonicalRedirectMiddleware(): express.RequestHandler {
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    const reqPath = req.path || '/';
    if (
      reqPath.startsWith('/api') ||
      reqPath === '/health' ||
      reqPath === '/status' ||
      reqPath === '/sitemap.xml' ||
      reqPath === '/robots.txt' ||
      reqPath === '/manifest.webmanifest' ||
      reqPath === '/sw.js' ||
      reqPath.startsWith('/assets/')
    ) {
      next();
      return;
    }

    const reqHostRaw = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    const reqHostNoPort = reqHostRaw.split(':')[0].toLowerCase();
    const isLocalHost =
      !reqHostNoPort ||
      reqHostNoPort === 'localhost' ||
      reqHostNoPort === '127.0.0.1' ||
      reqHostNoPort.endsWith('.local');

    const siteUrlEnv = (process.env.SITE_URL || '').trim().replace(/\/$/, '');
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
      .split(',')[0]
      .trim()
      .toLowerCase();

    // Force HTTPS in production behind proxy when configured
    if (!isLocalHost && process.env.NODE_ENV === 'production' && proto === 'http') {
      res.redirect(301, `https://${reqHostRaw}${req.originalUrl}`);
      return;
    }

    // Legacy Render host redirect when SITE_URL is configured to a custom/new domain
    if (!isLocalHost && siteUrlEnv) {
      try {
        const parsedSite = new URL(siteUrlEnv);
        const targetHost = parsedSite.host.toLowerCase();
        if (reqHostNoPort === 'himara-bboutique.onrender.com' && targetHost !== reqHostRaw.toLowerCase()) {
          res.redirect(301, `${parsedSite.origin}${req.originalUrl}`);
          return;
        }
      } catch {
        // ignore invalid SITE_URL
      }
    }

    // Optional canonical www / non-www redirect
    const forceWww = getForceWwwMode();
    if (!isLocalHost && forceWww !== 'none' && !reqHostNoPort.endsWith('.onrender.com')) {
      if (forceWww === 'www' && !reqHostNoPort.startsWith('www.')) {
        res.redirect(301, `https://www.${reqHostRaw}${req.originalUrl}`);
        return;
      }
      if (forceWww === 'non-www' && reqHostNoPort.startsWith('www.')) {
        res.redirect(301, `https://${reqHostRaw.replace(/^www\./i, '')}${req.originalUrl}`);
        return;
      }
    }

    // 301 Redirect legacy /boutique web URLs -> canonical Himara Render routes
    const lowerPath = reqPath.toLowerCase();
    if (lowerPath === '/boutique' || lowerPath === '/boutique/' || lowerPath.startsWith('/boutique/')) {
      const rest = reqPath.replace(/^\/boutique\/?/i, '');
      const queryIndex = req.originalUrl.indexOf('?');
      const qs = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
      let targetPath = '/';
      if (rest) {
        const mapped = rest.toLowerCase().replace(/\/+$/, '');
        if (mapped === 'app' || mapped === 'apps') targetPath = '/app';
        else if (mapped === 'kiosque') targetPath = '/kiosque';
        else if (mapped === 'evenement' || mapped === 'evenements') targetPath = '/evenement';
        else if (mapped === 'emploi' || mapped === 'emplois') targetPath = '/emplois';
        else if (mapped === 'mon-compte' || mapped === 'compte') targetPath = '/compte';
        else targetPath = `/${rest}`;
      }
      res.redirect(301, `${targetPath}${qs}`);
      return;
    }

    next();
  };
}

// ============================================================================
// 2. EN-TÊTES DE SÉCURITÉ HTTP (HSTS, CSP, X-Frame-Options) + COMPRESSION GZIP
// ============================================================================

export function applyProductionSecurityHeaders(req: express.Request, res: express.Response) {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (req.secure || xfProto.includes('https')) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  const referer = String(req.headers.referer || '');
  const insideAiStudioIframe = /aistudio\.google\.com/i.test(referer) ||
    String(req.headers['sec-fetch-dest'] || '').toLowerCase() === 'iframe';

  if (!insideAiStudioIframe) {
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  }

  // CSP permissive enough for Vite, Tailwind, Google Fonts, Firebase Auth, QR data URIs, payment redirects
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://plausible.io https://apis.google.com",
    "connect-src 'self' https: wss:",
    "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://js.stripe.com https://www.paypal.com https://checkout.cinetpay.com https://checkout.flutterwave.com",
    "frame-ancestors 'self' https://aistudio.google.com https://*.google.com",
  ].join('; ');
  res.setHeader('Content-Security-Policy', csp);
}

export function createSafeGzipMiddleware(): express.RequestHandler {
  return (req, res, next) => {
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (!/\bgzip\b/i.test(acceptEnc) || req.path.startsWith('/api/backups/')) {
      next();
      return;
    }

    const origJson = res.json.bind(res);
    const origSend = res.send.bind(res);

    res.json = ((body: unknown) => {
      try {
        const jsonStr = JSON.stringify(body);
        if (jsonStr.length >= 1024 && !res.headersSent) {
          const gz = zlib.gzipSync(Buffer.from(jsonStr, 'utf8'));
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          return res.end(gz);
        }
      } catch {
        // Fallback uncompressed
      }
      return origJson(body);
    }) as typeof res.json;

    res.send = ((body?: unknown) => {
      if (
        typeof body === 'string' &&
        body.length >= 1024 &&
        !res.headersSent &&
        !res.getHeader('Content-Encoding')
      ) {
        try {
          const gz = zlib.gzipSync(Buffer.from(body, 'utf8'));
          if (!res.getHeader('Content-Type')) {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
          }
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          return res.end(gz);
        } catch {
          // Fallback uncompressed
        }
      }
      return origSend(body);
    }) as typeof res.send;

    next();
  };
}

// ============================================================================
// 3. LIMITATION DES ALERTES ADMIN (MAX 1 ALERTE DU MÊME TYPE PAR HEURE)
// ============================================================================

const hourlyAlertThrottle = new Map<string, { windowStartMs: number; suppressedCount: number }>();

export function checkHourlyAlertThrottle(incidentKey: string): {
  allowExternalSend: boolean;
  previousSuppressedCount: number;
} {
  const now = Date.now();
  const oneHourMs = 60 * 60 * 1000;
  const key = (incidentKey || 'general').toLowerCase().slice(0, 80);
  const existing = hourlyAlertThrottle.get(key);
  if (!existing || now - existing.windowStartMs >= oneHourMs) {
    const prevSuppressed = existing?.suppressedCount || 0;
    hourlyAlertThrottle.set(key, { windowStartMs: now, suppressedCount: 0 });
    return { allowExternalSend: true, previousSuppressedCount: prevSuppressed };
  }
  existing.suppressedCount += 1;
  hourlyAlertThrottle.set(key, existing);
  return { allowExternalSend: false, previousSuppressedCount: existing.suppressedCount };
}

// ============================================================================
// 4. ENVOI E-MAIL TRANSACTIONNEL (RESEND / BREVO / MODE TEST)
// ============================================================================

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ delivered: boolean; provider: string; detail: string }> {
  const recipient = (params.to || '').trim();
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(recipient)) {
    return { delivered: false, provider: 'none', detail: 'Destinataire e-mail invalide ou absent.' };
  }

  if (getAppEnv() === 'test') {
    return {
      delivered: false,
      provider: 'sandbox_test',
      detail: 'APP_ENV=test : envoi externe d’e-mail désactivé (bac à sable).',
    };
  }

  const mailFrom = getMailFrom();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: mailFrom,
          to: [recipient],
          subject: params.subject,
          text: params.text,
          html: params.html || undefined,
        }),
      });
      if (resp.ok) {
        return { delivered: true, provider: 'Resend', detail: 'Envoyé via Resend API.' };
      }
      return { delivered: false, provider: 'Resend', detail: `HTTP ${resp.status}` };
    } catch (err) {
      return {
        delivered: false,
        provider: 'Resend',
        detail: err instanceof Error ? err.message : 'Erreur réseau Resend',
      };
    }
  }

  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  if (brevoKey) {
    try {
      const emailMatch = mailFrom.match(/<([^>]+)>/);
      const senderEmail = emailMatch ? emailMatch[1].trim() : mailFrom;
      const senderName = mailFrom.replace(/<[^>]+>/, '').trim() || getSiteName();
      const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: recipient }],
          subject: params.subject,
          textContent: params.text,
          htmlContent: params.html || undefined,
        }),
      });
      if (resp.ok) {
        return { delivered: true, provider: 'Brevo', detail: 'Envoyé via Brevo API.' };
      }
      return { delivered: false, provider: 'Brevo', detail: `HTTP ${resp.status}` };
    } catch (err) {
      return {
        delivered: false,
        provider: 'Brevo',
        detail: err instanceof Error ? err.message : 'Erreur réseau Brevo',
      };
    }
  }

  return {
    delivered: false,
    provider: 'queue_only',
    detail: 'Aucun fournisseur e-mail configuré (RESEND_API_KEY ou BREVO_API_KEY).',
  };
}

// ============================================================================
// 5. STOCKAGE JSON POUR TICKETS QR, CONTACT, AVIS, RETRAITS, ANALYTICS
// ============================================================================

export interface TicketCheckinRecord {
  ticketCode: string;
  orderId: string;
  itemId: string;
  holderName: string;
  scannedAt: string;
  scannedBy: string;
}

export interface ContactSubmissionRecord {
  id: string;
  senderName: string;
  senderEmail: string;
  senderPhone: string;
  subject: string;
  message: string;
  status: 'nouveau' | 'lu' | 'repondu';
  createdAt: string;
}

export interface ContentReportRecord {
  id: string;
  targetType: 'item' | 'job' | 'shop' | 'review';
  targetId: string;
  reason: string;
  reporterContact?: string;
  status: 'nouveau' | 'traite';
  createdAt: string;
}

export interface SellerWithdrawalRecord {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  amountUsd: number;
  channel: string;
  destination: string;
  status: 'En attente' | 'Approuvé & Payé' | 'Refusé';
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsAggregateStore {
  totalViews: number;
  totalProductViews: number;
  totalAddToCart: number;
  totalCheckoutStarts: number;
  totalPaidOrders: number;
  byPath: Record<string, number>;
  byItemId: Record<string, number>;
  byReferrer: Record<string, number>;
  updatedAt: string;
}

function readJsonArrayFile<T>(filePath: string): T[] {
  try {
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function readTicketCheckins(ctx: ProductionContext): TicketCheckinRecord[] {
  return readJsonArrayFile<TicketCheckinRecord>(path.resolve(ctx.dataDir, 'himara-ticket-checkins.json'));
}

export function writeTicketCheckins(ctx: ProductionContext, rows: TicketCheckinRecord[]) {
  ctx.writeManagedFile(
    path.resolve(ctx.dataDir, 'himara-ticket-checkins.json'),
    JSON.stringify(rows.slice(0, 2000), null, 2),
    'himara-ticket-checkins.json',
    0o600
  );
}

export function readContactSubmissions(ctx: ProductionContext): ContactSubmissionRecord[] {
  return readJsonArrayFile<ContactSubmissionRecord>(path.resolve(ctx.dataDir, 'himara-contacts.json'));
}

export function writeContactSubmissions(ctx: ProductionContext, rows: ContactSubmissionRecord[]) {
  ctx.writeManagedFile(
    path.resolve(ctx.dataDir, 'himara-contacts.json'),
    JSON.stringify(rows.slice(0, 500), null, 2),
    'himara-contacts.json',
    0o600
  );
}

export function readContentReports(ctx: ProductionContext): ContentReportRecord[] {
  return readJsonArrayFile<ContentReportRecord>(path.resolve(ctx.dataDir, 'himara-content-reports.json'));
}

export function writeContentReports(ctx: ProductionContext, rows: ContentReportRecord[]) {
  ctx.writeManagedFile(
    path.resolve(ctx.dataDir, 'himara-content-reports.json'),
    JSON.stringify(rows.slice(0, 400), null, 2),
    'himara-content-reports.json',
    0o600
  );
}

export function readSellerWithdrawals(ctx: ProductionContext): SellerWithdrawalRecord[] {
  return readJsonArrayFile<SellerWithdrawalRecord>(path.resolve(ctx.dataDir, 'himara-seller-withdrawals.json'));
}

export function writeSellerWithdrawals(ctx: ProductionContext, rows: SellerWithdrawalRecord[]) {
  ctx.writeManagedFile(
    path.resolve(ctx.dataDir, 'himara-seller-withdrawals.json'),
    JSON.stringify(rows.slice(0, 500), null, 2),
    'himara-seller-withdrawals.json',
    0o600
  );
}

export function readIdempotencyMap(ctx: ProductionContext): Record<string, { orderId: string; createdAt: string }> {
  try {
    const file = path.resolve(ctx.dataDir, 'himara-order-idempotency.json');
    if (!fs.existsSync(file)) return {};
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, { orderId: string; createdAt: string }>) : {};
  } catch {
    return {};
  }
}

export function writeIdempotencyEntry(ctx: ProductionContext, key: string, orderId: string) {
  const cur = readIdempotencyMap(ctx);
  const entries = Object.entries(cur).slice(-400);
  entries.push([key, { orderId, createdAt: new Date().toISOString() }]);
  const next = Object.fromEntries(entries);
  ctx.writeManagedFile(
    path.resolve(ctx.dataDir, 'himara-order-idempotency.json'),
    JSON.stringify(next, null, 2),
    'himara-order-idempotency.json',
    0o600
  );
}

export function readAnalyticsStore(ctx: ProductionContext): AnalyticsAggregateStore {
  try {
    const file = path.resolve(ctx.dataDir, 'himara-analytics-stats.json');
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<AnalyticsAggregateStore>;
      return {
        totalViews: Number(parsed.totalViews || 0),
        totalProductViews: Number(parsed.totalProductViews || 0),
        totalAddToCart: Number(parsed.totalAddToCart || 0),
        totalCheckoutStarts: Number(parsed.totalCheckoutStarts || 0),
        totalPaidOrders: Number(parsed.totalPaidOrders || 0),
        byPath: parsed.byPath && typeof parsed.byPath === 'object' ? parsed.byPath : {},
        byItemId: parsed.byItemId && typeof parsed.byItemId === 'object' ? parsed.byItemId : {},
        byReferrer: parsed.byReferrer && typeof parsed.byReferrer === 'object' ? parsed.byReferrer : {},
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // default below
  }
  return {
    totalViews: 0,
    totalProductViews: 0,
    totalAddToCart: 0,
    totalCheckoutStarts: 0,
    totalPaidOrders: 0,
    byPath: {},
    byItemId: {},
    byReferrer: {},
    updatedAt: new Date().toISOString(),
  };
}

export function recordAnalyticsEvent(
  ctx: ProductionContext,
  evt: {
    eventType: 'pageview' | 'product_view' | 'add_to_cart' | 'checkout_start' | 'order_paid';
    routePath?: string;
    itemId?: string;
    referrerHost?: string;
  }
): AnalyticsAggregateStore {
  const store = readAnalyticsStore(ctx);
  if (evt.eventType === 'pageview') store.totalViews += 1;
  if (evt.eventType === 'product_view') store.totalProductViews += 1;
  if (evt.eventType === 'add_to_cart') store.totalAddToCart += 1;
  if (evt.eventType === 'checkout_start') store.totalCheckoutStarts += 1;
  if (evt.eventType === 'order_paid') store.totalPaidOrders += 1;

  if (evt.routePath) {
    const cleanPath = evt.routePath.slice(0, 100);
    store.byPath[cleanPath] = (store.byPath[cleanPath] || 0) + 1;
  }
  if (evt.itemId) {
    const cleanItem = evt.itemId.slice(0, 100);
    store.byItemId[cleanItem] = (store.byItemId[cleanItem] || 0) + 1;
  }
  if (evt.referrerHost) {
    const cleanRef = evt.referrerHost.slice(0, 100);
    store.byReferrer[cleanRef] = (store.byReferrer[cleanRef] || 0) + 1;
  }
  store.updatedAt = new Date().toISOString();

  ctx.writeManagedFile(
    path.resolve(ctx.dataDir, 'himara-analytics-stats.json'),
    JSON.stringify(store, null, 2),
    'himara-analytics-stats.json',
    0o600
  );
  return store;
}

// ============================================================================
// 6. LIENS DE TÉLÉCHARGEMENT SIGNÉS ET EXPIRANTS (HMAC-SHA256)
// ============================================================================

export function signDownloadToken(
  ctx: ProductionContext,
  payload: { orderId: string; itemId: string; ttlSeconds?: number }
): { token: string; expiresAt: number; downloadUrl: string } {
  const expiresAt = Date.now() + (payload.ttlSeconds ?? 3600) * 1000;
  const rawObj = { o: payload.orderId, i: payload.itemId, exp: expiresAt };
  const b64 = Buffer.from(JSON.stringify(rawObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', ctx.getOrderHmacSecret())
    .update(`DLv1.${b64}`)
    .digest('base64url');
  const token = `${b64}.${sig}`;
  return {
    token,
    expiresAt,
    downloadUrl: `/api/downloads/${encodeURIComponent(token)}`,
  };
}

export function verifyDownloadToken(
  ctx: ProductionContext,
  token: string
): { valid: boolean; expired?: boolean; orderId?: string; itemId?: string } {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return { valid: false };
  const [b64, sig] = parts;
  const expected = crypto
    .createHmac('sha256', ctx.getOrderHmacSecret())
    .update(`DLv1.${b64}`)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }
  try {
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as {
      o?: string;
      i?: string;
      exp?: number;
    };
    if (!parsed.o || !parsed.i || typeof parsed.exp !== 'number') {
      return { valid: false };
    }
    if (Date.now() > parsed.exp) {
      return { valid: false, expired: true };
    }
    return { valid: true, orderId: parsed.o, itemId: parsed.i };
  } catch {
    return { valid: false };
  }
}

// ============================================================================
// 7. ROBOTS.TXT, SITEMAP.XML DYNAMIQUE & RENDU HTML SSR / METADONNÉES SEO
// ============================================================================

export function buildRobotsTxt(siteUrl: string): string {
  const cleanSite = siteUrl.replace(/\/$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /edifice-prive-himara',
    'Disallow: /checkout',
    'Disallow: /panier',
    'Disallow: /compte',
    '',
    `Sitemap: ${cleanSite}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(
  siteUrl: string,
  catalog: {
    items: Array<Record<string, unknown>>;
    sellerShops: Array<Record<string, unknown>>;
    jobOffers: Array<Record<string, unknown>>;
  },
  legalSlugs: string[]
): string {
  const cleanSite = siteUrl.replace(/\/$/, '');
  const nowDate = new Date().toISOString().split('T')[0];

  const escapeXml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const urls: Array<{ loc: string; priority: string; changefreq: string }> = [
    { loc: `${cleanSite}/`, priority: '1.0', changefreq: 'daily' },
    { loc: `${cleanSite}/app`, priority: '0.9', changefreq: 'daily' },
    { loc: `${cleanSite}/kiosque`, priority: '0.9', changefreq: 'daily' },
    { loc: `${cleanSite}/evenement`, priority: '0.9', changefreq: 'daily' },
    { loc: `${cleanSite}/emplois`, priority: '0.9', changefreq: 'daily' },
    { loc: `${cleanSite}/apps`, priority: '0.8', changefreq: 'weekly' },
    { loc: `${cleanSite}/domaines`, priority: '0.8', changefreq: 'weekly' },
    { loc: `${cleanSite}/email`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${cleanSite}/sites`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${cleanSite}/hebergement`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${cleanSite}/securite`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${cleanSite}/a-propos`, priority: '0.7', changefreq: 'monthly' },
    { loc: `${cleanSite}/faq`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${cleanSite}/plan-du-site`, priority: '0.6', changefreq: 'weekly' },
    { loc: `${cleanSite}/contact`, priority: '0.6', changefreq: 'monthly' },
  ];

  for (const it of catalog.items) {
    if (it.status && it.status !== 'Publié') continue;
    const id = String(it.id || '').trim();
    if (!id) continue;
    urls.push({
      loc: `${cleanSite}/produit/${encodeURIComponent(id)}`,
      priority: '0.8',
      changefreq: 'weekly',
    });
  }

  for (const sh of catalog.sellerShops) {
    if (sh.status && sh.status !== 'Ouverte' && sh.status !== 'Publiée') continue;
    const slug = String(sh.slug || '').trim();
    if (!slug) continue;
    urls.push({
      loc: `${cleanSite}/vendeur/${encodeURIComponent(slug)}`,
      priority: '0.7',
      changefreq: 'weekly',
    });
  }

  for (const jb of catalog.jobOffers) {
    if (jb.status && jb.status !== 'Publiée' && jb.status !== 'Publié') continue;
    const id = String(jb.id || '').trim();
    if (!id) continue;
    urls.push({
      loc: `${cleanSite}/offre/${encodeURIComponent(id)}`,
      priority: '0.7',
      changefreq: 'weekly',
    });
  }

  for (const slug of legalSlugs) {
    urls.push({
      loc: `${cleanSite}/legal/${encodeURIComponent(slug)}`,
      priority: '0.4',
      changefreq: 'monthly',
    });
  }

  const body = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${nowDate}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function injectDynamicSeoAndSsrHtml(opts: {
  baseHtml: string;
  req: express.Request;
  siteUrl: string;
  siteName: string;
  supportEmail: string;
  items: Array<Record<string, unknown>>;
  sellerShops: Array<Record<string, unknown>>;
  jobOffers: Array<Record<string, unknown>>;
}): { html: string; httpStatus: number; isNoIndex: boolean } {
  const escHtml = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const reqPath = (opts.req.path || '/').replace(/\/+$/, '') || '/';
  const lower = reqPath.toLowerCase();
  const cleanSiteUrl = opts.siteUrl.replace(/\/$/, '');

  const privatePrefixes = ['/admin', '/edifice-prive-himara', '/checkout', '/panier', '/compte', '/account'];
  const isNoIndex = privatePrefixes.some((p) => lower === p || lower.startsWith(`${p}/`));

  let title = `${opts.siteName} — App's, Kiosque, Événement & Emplois`;
  let description = `Infrastructure officielle ${opts.siteName} (Himara Group — L'Okapi du monde) : Applications vérifiées SHA-256, Himara Kiosque (NDOTO de Fabrice Mwepu), Himara Événement et Himara Emplois.`;
  let canonicalUrl = `${cleanSiteUrl}${reqPath === '/' ? '/' : reqPath}`;
  let ogImage = `${cleanSiteUrl}/assets/aistudio/ndoto-couverture-1600x2400_888f7043.png`;
  let ssrBodyHtml = '';
  let httpStatus = 200;

  const organizationLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Himara Group',
    alternateName: opts.siteName,
    url: cleanSiteUrl,
    email: opts.supportEmail,
    founder: {
      '@type': 'Person',
      name: 'Fabrice Mwepu',
    },
    slogan: "L'Okapi du monde",
  };

  const websiteLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: `${opts.siteName} — L'Okapi du monde`,
    url: cleanSiteUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${cleanSiteUrl}/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  const ldScripts: Array<Record<string, unknown>> = [organizationLd, websiteLd];

  // Dynamic route inspection
  const knownStaticRoutes = new Set([
    '/',
    '/render',
    '/apps',
    '/himara-apps',
    '/render-apps',
    '/domaines',
    '/email',
    '/sites',
    '/hebergement',
    '/securite',
    '/tarifs',
    '/app',
    '/kiosque',
    '/evenement',
    '/emploi',
    '/emplois',
    '/publier',
    '/panier',
    '/checkout',
    '/compte',
    '/account',
    '/boutiques',
    '/vendeur',
    '/developpeur',
    '/aide',
    '/faq',
    '/a-propos',
    '/plan-du-site',
    '/fondateur',
    '/contact',
    '/statut',
    '/admin',
    '/edifice-prive-himara',
  ]);

  if (lower.startsWith('/produit/') || lower.startsWith('/item/')) {
    const id = decodeURIComponent(reqPath.replace(/^\/(produit|item)\//i, '').trim());
    const found = opts.items.find((i) => String(i.id || '') === id && (!i.status || i.status === 'Publié'));
    if (found) {
      const pTitle = String(found.title || 'Produit');
      const pCreator = String(found.creator || 'Partenaire Himara');
      const pSummary = String(found.summary || found.description || '').slice(0, 180);
      const pPrice = Number(found.priceUsd || 0);
      const pBranch = String(found.branch || 'kiosque');
      const pImg = String(found.coverImageUrl || '').trim();
      if (pImg && pImg.startsWith('/')) ogImage = `${cleanSiteUrl}${pImg}`;
      else if (pImg && /^https?:\/\//i.test(pImg)) ogImage = pImg;

      title = `${pTitle} (${pCreator}) — ${opts.siteName}`;
      description = pSummary || `${pTitle} par ${pCreator} sur ${opts.siteName}.`;

      const reviews = Array.isArray(found.reviews)
        ? (found.reviews as Array<Record<string, unknown>>).filter((r) => r.moderatedStatus !== 'Masqué')
        : [];
      const realReviewCount = reviews.length;

      const entityLd: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': pBranch === 'evenement' ? 'Event' : pBranch === 'kiosque' && String(found.sha256OrIsbn || '').includes('ISBN') ? 'Book' : 'Product',
        name: pTitle,
        description: String(found.description || pSummary),
        image: ogImage,
        url: canonicalUrl,
        offers: {
          '@type': 'Offer',
          price: pPrice.toFixed(2),
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
          url: canonicalUrl,
        },
      };
      if (realReviewCount > 0) {
        const avg = reviews.reduce((acc, r) => acc + Number(r.rating || 5), 0) / realReviewCount;
        entityLd.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: avg.toFixed(1),
          reviewCount: realReviewCount,
        };
      }
      ldScripts.push(entityLd, {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: opts.siteName, item: cleanSiteUrl },
          { '@type': 'ListItem', position: 2, name: pTitle, item: canonicalUrl },
        ],
      });

      ssrBodyHtml = `<main style="max-width:780px;margin:2rem auto;padding:1.5rem;font-family:sans-serif;color:#17231D">
        <p><a href="/">Accueil ${escHtml(opts.siteName)}</a> / <a href="/${escHtml(pBranch)}">${escHtml(pBranch)}</a></p>
        <h1>${escHtml(pTitle)}</h1>
        <p><strong>Auteur / Créateur :</strong> ${escHtml(pCreator)} · <strong>Prix :</strong> ${pPrice === 0 ? 'Gratuit' : `${pPrice.toFixed(2)} USD`}</p>
        <p>${escHtml(String(found.description || pSummary))}</p>
        ${found.sha256OrIsbn ? `<p><code>${escHtml(found.sha256OrIsbn)}</code></p>` : ''}
      </main>`;
    } else {
      httpStatus = 404;
      title = `Produit introuvable (404) — ${opts.siteName}`;
      ssrBodyHtml = `<main style="max-width:680px;margin:2rem auto;padding:1.5rem"><h1>Contenu retiré ou introuvable</h1><p>Ce produit n'est plus disponible ou son adresse a changé. <a href="/">Retourner sur ${escHtml(opts.siteName)}</a>.</p></main>`;
    }
  } else if (lower.startsWith('/vendeur/') || lower.startsWith('/boutique/')) {
    const slug = decodeURIComponent(reqPath.replace(/^\/(vendeur|boutique)\//i, '').trim());
    const shop = opts.sellerShops.find((s) => String(s.slug || '').toLowerCase() === slug.toLowerCase());
    if (shop) {
      const sName = String(shop.shopName || slug);
      title = `${sName} — Vitrine Partenaire ${opts.siteName}`;
      description = String(shop.tagline || shop.specialty || `Boutique partenaire officielle sur ${opts.siteName}.`);
      ssrBodyHtml = `<main style="max-width:760px;margin:2rem auto;padding:1.5rem"><h1>${escHtml(sName)}</h1><p>${escHtml(description)}</p></main>`;
    } else {
      httpStatus = 404;
      title = `Boutique introuvable (404) — ${opts.siteName}`;
    }
  } else if (lower.startsWith('/offre/')) {
    const offerId = decodeURIComponent(reqPath.replace(/^\/offre\//i, '').trim());
    const job = opts.jobOffers.find((j) => String(j.id || '') === offerId);
    if (job) {
      const jTitle = String(job.title || 'Offre d’emploi');
      const jCompany = String(job.companyName || 'Recruteur Himara Emplois');
      title = `${jTitle} (${jCompany}) — Himara Emplois · ${opts.siteName}`;
      description = String(job.summary || `${jTitle} chez ${jCompany}. Candidature 100% gratuite (0 $).`);
      ldScripts.push({
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: jTitle,
        description: String(job.description || description),
        hiringOrganization: { '@type': 'Organization', name: jCompany },
        jobLocation: {
          '@type': 'Place',
          address: { '@type': 'PostalAddress', addressLocality: String(job.city || ''), addressCountry: String(job.country || 'CD') },
        },
        datePosted: String(job.publishedAt || ''),
        validThrough: String(job.deadlineAt || ''),
      });
      ssrBodyHtml = `<main style="max-width:760px;margin:2rem auto;padding:1.5rem"><h1>${escHtml(jTitle)}</h1><p>${escHtml(jCompany)} · ${escHtml(job.city || '')}</p><p>${escHtml(description)}</p></main>`;
    } else {
      httpStatus = 404;
      title = `Offre introuvable (404) — ${opts.siteName}`;
    }
  } else if (lower.startsWith('/legal/')) {
    const slug = decodeURIComponent(reqPath.replace(/^\/legal\//i, '').trim());
    title = `Documents légaux (${slug}) — ${opts.siteName}`;
  } else if (!knownStaticRoutes.has(lower)) {
    httpStatus = 404;
    title = `Page introuvable (404) — ${opts.siteName}`;
    ssrBodyHtml = `<main style="max-width:680px;margin:2rem auto;padding:1.5rem"><h1>404 · Page introuvable</h1><p>La page demandée n'existe pas sur ${escHtml(opts.siteName)}. <a href="/">Accueil</a> · <a href="/plan-du-site">Plan du site</a></p></main>`;
  } else if (lower === '/app' || lower === '/apps' || lower === '/render-apps') {
    title = `Himara App's — Applications vérifiées SHA-256 · ${opts.siteName}`;
    description = `Téléchargez et publiez des applications Android, iPhone, Windows et Web vérifiées SHA-256 sur ${opts.siteName}.`;
  } else if (lower === '/kiosque') {
    title = `Himara Kiosque — Livres, Mémoires, Musique & Œuvres · ${opts.siteName}`;
    description = `Découvrez NDOTO de Fabrice Mwepu, mémoires académiques, musique et œuvres protégées HIM-DROITS sur Himara Kiosque.`;
  } else if (lower === '/evenement') {
    title = `Himara Événement — Conférences, Concerts & Billetterie QR · ${opts.siteName}`;
    description = `Réservez vos billets officiels à Code QR cryptographique sur Himara Événement (${opts.siteName}).`;
  } else if (lower === '/emplois' || lower === '/emploi') {
    title = `Himara Emplois — Offres vérifiées & Candidatures gratuites (0 $) · ${opts.siteName}`;
    description = `Offres d'emploi et candidatures strictement gratuites sous le Règlement Himara Render.`;
  } else if (lower === '/a-propos') {
    title = `À propos de Himara Group — ${opts.siteName}`;
  } else if (lower === '/faq') {
    title = `Centre d'aide & FAQ — ${opts.siteName}`;
  } else if (lower === '/plan-du-site') {
    title = `Plan du site — ${opts.siteName}`;
  }

  if (!ssrBodyHtml && httpStatus === 200) {
    const publicHighlights = opts.items
      .filter((i) => !i.status || i.status === 'Publié')
      .slice(0, 8)
      .map(
        (it) =>
          `<li><a href="/produit/${encodeURIComponent(String(it.id || ''))}">${escHtml(it.title)}</a> — ${escHtml(it.creator)} (${Number(it.priceUsd || 0) === 0 ? 'Gratuit' : `${Number(it.priceUsd).toFixed(2)} $`})</li>`
      )
      .join('');
    ssrBodyHtml = `<noscript><main style="max-width:860px;margin:2rem auto;padding:1.5rem;font-family:sans-serif;color:#17231D">
      <h1>${escHtml(title)}</h1>
      <p>${escHtml(description)}</p>
      <nav aria-label="Branches">
        <a href="/app">Himara App's</a> · <a href="/kiosque">Himara Kiosque</a> · <a href="/evenement">Himara Événement</a> · <a href="/emplois">Himara Emplois</a> · <a href="/a-propos">À propos</a> · <a href="/faq">FAQ</a> · <a href="/plan-du-site">Plan du site</a>
      </nav>
      <ul>${publicHighlights}</ul>
    </main></noscript>`;
  }

  const googleVerif = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
  const bingVerif = (process.env.BING_SITE_VERIFICATION || '').trim();

  const seoHeadBlock = [
    `<title>${escHtml(title)}</title>`,
    `<meta name="description" content="${escHtml(description)}" />`,
    `<link rel="canonical" href="${escHtml(canonicalUrl)}" />`,
    isNoIndex ? `<meta name="robots" content="noindex, nofollow" />` : `<meta name="robots" content="index, follow" />`,
    googleVerif ? `<meta name="google-site-verification" content="${escHtml(googleVerif)}" />` : '',
    bingVerif ? `<meta name="msvalidate.01" content="${escHtml(bingVerif)}" />` : '',
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escHtml(opts.siteName)}" />`,
    `<meta property="og:title" content="${escHtml(title)}" />`,
    `<meta property="og:description" content="${escHtml(description)}" />`,
    `<meta property="og:url" content="${escHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escHtml(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escHtml(title)}" />`,
    `<meta name="twitter:description" content="${escHtml(description)}" />`,
    `<meta name="twitter:image" content="${escHtml(ogImage)}" />`,
    ...ldScripts.map((ld) => `<script type="application/ld+json">${JSON.stringify(ld)}</script>`),
  ]
    .filter(Boolean)
    .join('\n    ');

  let outHtml = opts.baseHtml;
  // Clean existing dynamic tags cleanly so no duplicates appear
  outHtml = outHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[\s\S]*?>/i, '')
    .replace(/<link\s+rel="canonical"[\s\S]*?>/i, '')
    .replace(/<meta\s+name="robots"[\s\S]*?>/i, '')
    .replace(/<meta\s+property="og:(?:title|description|type|site_name|image|url)"[\s\S]*?>/gi, '')
    .replace(/<meta\s+name="twitter:(?:card|title|description|image)"[\s\S]*?>/gi, '')
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, '');

  outHtml = outHtml.replace('</head>', `    ${seoHeadBlock}\n  </head>`);
  outHtml = outHtml.replace('<div id="root"></div>', `<div id="root">${ssrBodyHtml}</div>`);

  return { html: outHtml, httpStatus, isNoIndex };
}
