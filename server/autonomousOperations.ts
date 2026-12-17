import crypto from 'crypto';
import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import path from 'path';
import tls from 'tls';
import type pg from 'pg';
import {
  type AiEngineContext,
  runQuickStructuredAiPrompt,
} from './aiEngine.ts';
import {
  MR_KWITI_PROMPT_INNOVATION,
  MR_KWITI_PROMPT_MESSAGERIE,
  MR_KWITI_PROMPT_SUPPORT,
} from '../src/data/mrKwitiPrompts.ts';

export interface OpsContext extends AiEngineContext {
  officialAdminEmail: string;
  officialAdminPhone: string;
  dispatchExternalComms: (input: {
    channel: 'email' | 'whatsapp' | 'all';
    severity: 'info' | 'warning' | 'critical';
    subject: string;
    message: string;
    actor: string;
    ip?: string;
    triggeredByAi?: boolean;
  }) => Promise<{ id: string; deliveryStatus: string; timestamp: string }>;
}

// ---------------------------------------------------------------------------
// 1. MR KWITI MESSAGERIE — HIMARA COMMUNICATION AI
// ---------------------------------------------------------------------------
export interface CommsInboxMessage {
  id: string;
  channel: 'email' | 'whatsapp' | 'web' | 'sms';
  direction: 'inbound' | 'outbound';
  senderName: string;
  senderContact: string;
  recipientContact: string;
  subject: string;
  body: string;
  category: string;
  priority: 'basse' | 'normale' | 'haute' | 'urgente';
  language: string;
  aiDraft: string;
  aiModel: string;
  approvalStatus: 'recu' | 'brouillon_ia' | 'en_attente_validation' | 'approuve_envoye' | 'rejete';
  approvedBy: string;
  approvedAt: string | null;
  externalMessageId: string;
  followUpAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// 2. MR KWITI INNOVATION — HIMARA WEBMASTER AI
// ---------------------------------------------------------------------------
export interface WebmasterSiteRecord {
  id: string;
  name: string;
  url: string;
  platform: 'himara_render' | 'wordpress' | 'cloudflare' | 'web' | 'api';
  ownerName: string;
  ownerEmail: string;
  wordpressApiUrl: string;
  lastStatusCode: number | null;
  lastLatencyMs: number | null;
  sslValid: boolean | null;
  brokenLinksCount: number;
  lastCheckedAt: string | null;
  healthState: 'sain' | 'degrade' | 'hors_ligne' | 'inconnu';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebmasterProjectRecord {
  id: string;
  clientName: string;
  clientContact: string;
  projectName: string;
  domainName: string;
  specifications: string;
  progressPct: number;
  status: 'cadrage' | 'en_cours' | 'recette' | 'en_ligne' | 'maintenance' | 'suspendu';
  incidentsNotes: string;
  interventionsLog: Array<{ date: string; summary: string; actor: string }>;
  dueDate: string;
  pendingHumanApproval: boolean;
  approvalActionSummary: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebmasterCheckRecord {
  id: string;
  siteId: string;
  checkedAt: string;
  httpStatus: number | null;
  latencyMs: number;
  sslOk: boolean;
  seoTitle: string;
  brokenLinks: string[];
  summary: string;
}

// ---------------------------------------------------------------------------
// 3. MR KWITI ASSISTANCE CLIENTÈLE — HIMARA CUSTOMER CARE AI (CRM)
// ---------------------------------------------------------------------------
export interface CrmCustomerRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  preferredChannel: string;
  language: string;
  loyaltyTier: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CrmTicketRecord {
  id: string;
  customerId: string | null;
  customerName: string;
  customerContact: string;
  channel: string;
  category: string;
  priority: 'basse' | 'normale' | 'haute' | 'urgente';
  status: 'ouvert' | 'ia_repondu' | 'escalade_humain' | 'resolu' | 'ferme';
  subject: string;
  messages: Array<{ sender: 'client' | 'ia' | 'admin'; text: string; at: string }>;
  aiSummary: string;
  escalationReason: string;
  assignedTo: string;
  csatScore: number | null;
  firstResponseMs: number | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// 4. ESPACE CLIENT RENDER INDÉPENDANT (HORS FIREBASE)
// ---------------------------------------------------------------------------
export interface IndependentClientBundle {
  workspace: {
    uid: string;
    displayName: string;
    accountStatus: 'actif' | 'suspendu';
    createdAtIso: string;
    updatedAtIso: string;
  };
  privateProfile: {
    ownerId: string;
    email: string;
    phone: string;
    companyName: string;
    countryCity: string;
    createdAtIso: string;
    updatedAtIso: string;
  };
  sites: Array<{
    id: string;
    ownerId: string;
    name: string;
    slug: string;
    templateId: 'boutique' | 'portfolio' | 'eglise' | 'entreprise' | 'restaurant' | 'ecole' | 'evenement';
    status: 'brouillon' | 'en_attente' | 'valide' | 'suspendu';
    customDomain: string;
    createdAtIso: string;
    updatedAtIso: string;
  }>;
  domains: Array<{
    id: string;
    ownerId: string;
    domainName: string;
    extension: string;
    status: 'en_attente' | 'actif' | 'expire' | 'suspendu';
    expiresAtIso: string;
    createdAtIso: string;
    updatedAtIso: string;
  }>;
  emails: Array<{
    id: string;
    ownerId: string;
    address: string;
    domainName: string;
    status: 'en_attente' | 'actif' | 'suspendu';
    expiresAtIso: string;
    createdAtIso: string;
    updatedAtIso: string;
  }>;
  orders: Array<{
    id: string;
    ownerId: string;
    serviceType: 'domaine' | 'email' | 'site' | 'hebergement' | 'pack';
    targetLabel: string;
    note: string;
    status: 'recue' | 'en_attente_de_paiement' | 'payee' | 'livree' | 'annulee';
    expiresAtIso: string;
    createdAtIso: string;
    updatedAtIso: string;
  }>;
  tickets: Array<{
    id: string;
    ownerId: string;
    subject: string;
    category: 'domaine' | 'email' | 'site' | 'hebergement' | 'facturation' | 'autre';
    message: string;
    status: 'ouvert' | 'en_cours' | 'resolu';
    adminReply: string;
    createdAtIso: string;
    updatedAtIso: string;
  }>;
}

function readJsonList<T>(dataDir: string, filename: string, seed: T[] = []): T[] {
  const filePath = path.resolve(dataDir, filename);
  try {
    if (!fs.existsSync(filePath)) return seed;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? (parsed as T[]) : seed;
  } catch {
    return seed;
  }
}

function writeJsonList<T>(ctx: OpsContext, filename: string, list: T[]) {
  const filePath = path.resolve(ctx.dataDir, filename);
  ctx.writeManagedFile(filePath, JSON.stringify(list, null, 2), filename, 0o600);
}

// ===========================================================================
// COMMUNICATION AI HELPERS
// ===========================================================================
export function listCommsInbox(ctx: OpsContext): CommsInboxMessage[] {
  const list = readJsonList<CommsInboxMessage>(ctx.dataDir, 'himara-comms-inbox.json');
  return list;
}

export async function ingestInboundCommMessage(
  ctx: OpsContext,
  input: {
    channel: 'email' | 'whatsapp' | 'web' | 'sms';
    senderName: string;
    senderContact: string;
    subject?: string;
    body: string;
    autoDraftWithAi?: boolean;
  }
): Promise<CommsInboxMessage> {
  const nowIso = new Date().toISOString();
  const id = `COM-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  let category = 'information';
  let priority: CommsInboxMessage['priority'] = 'normale';
  let language = 'fr';
  let aiDraft = '';
  let aiModel = '';
  let approvalStatus: CommsInboxMessage['approvalStatus'] = 'recu';

  const lower = `${input.subject || ''} ${input.body}`.toLowerCase();
  if (/urgent|bloqué|panne|erreur|paiement|remboursement|arnaque|litige/.test(lower)) {
    priority = 'urgente';
  } else if (/devis|tarif|acheter|site|domaine|partenariat|entreprise/.test(lower)) {
    priority = 'haute';
  }
  if (/paiement|m-pesa|airtel|orange|illicocash|rawbank|visa|paypal/.test(lower)) category = 'paiement';
  else if (/devis|prix|tarif|combien|domaine|site web/.test(lower)) category = 'devis';
  else if (/partenariat|vendeur|boutique/.test(lower)) category = 'partenariat';
  else if (/réclamation|plainte|problème|bug|erreur/.test(lower)) category = 'reclamation';

  if (input.autoDraftWithAi !== false) {
    try {
      const prompt = [
        `Message entrant (${input.channel.toUpperCase()}) de ${input.senderName || 'Client'} (${input.senderContact || 'contact non précisé'}).`,
        input.subject ? `Objet : ${input.subject}` : '',
        `Contenu : ${input.body}`,
        '',
        'Rédige une réponse professionnelle prête à être validée par l’administrateur avant envoi. Mentionne le canal approprié et garde les faits exacts de Himara Render & Boutique.',
      ]
        .filter(Boolean)
        .join('\n');
      const aiRes = await runQuickStructuredAiPrompt(ctx, {
        agentName: 'Mr Kwiti Messagerie',
        routeName: '/api/comms/inbox',
        systemInstruction: MR_KWITI_PROMPT_MESSAGERIE,
        userPrompt: prompt,
      });
      aiDraft = aiRes.text;
      aiModel = `${aiRes.provider}:${aiRes.model}`;
      approvalStatus = 'en_attente_validation';
    } catch {
      approvalStatus = 'recu';
    }
  }

  const record: CommsInboxMessage = {
    id,
    channel: input.channel,
    direction: 'inbound',
    senderName: input.senderName.slice(0, 100) || 'Contact entrant',
    senderContact: input.senderContact.slice(0, 140),
    recipientContact: input.channel === 'email' ? ctx.officialAdminEmail : ctx.officialAdminPhone || ctx.officialAdminEmail,
    subject: (input.subject || `Message ${input.channel.toUpperCase()}`).slice(0, 160),
    body: input.body.slice(0, 4000),
    category,
    priority,
    language,
    aiDraft,
    aiModel,
    approvalStatus,
    approvedBy: '',
    approvedAt: null,
    externalMessageId: '',
    followUpAt: priority === 'haute' ? new Date(Date.now() + 24 * 3600_000).toISOString() : null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const list = listCommsInbox(ctx);
  list.unshift(record);
  writeJsonList(ctx, 'himara-comms-inbox.json', list.slice(0, 300));

  if (ctx.pgPool) {
    try {
      await ctx.pgPool.query(
        `INSERT INTO comms_messages
         (id, channel, direction, sender_name, sender_contact, recipient_contact, subject, body, category, priority, language, ai_draft, ai_model, approval_status, follow_up_at, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          record.id,
          record.channel,
          record.direction,
          record.senderName,
          record.senderContact,
          record.recipientContact,
          record.subject,
          record.body,
          record.category,
          record.priority,
          record.language,
          record.aiDraft,
          record.aiModel,
          record.approvalStatus,
          record.followUpAt,
          record.createdAt,
          record.updatedAt,
        ]
      );
    } catch {
      // Déjà stocké dans JSON / KV
    }
  }

  return record;
}

export async function approveAndSendCommsMessage(
  ctx: OpsContext,
  id: string,
  input: { editedDraft?: string; approvedBy: string }
): Promise<{ message: CommsInboxMessage; deliveryStatus: string }> {
  const list = listCommsInbox(ctx);
  const idx = list.findIndex((m) => m.id === id);
  if (idx === -1) {
    throw new Error('Message introuvable dans la file Communication AI.');
  }
  const current = list[idx];
  const textToSend = (input.editedDraft ?? current.aiDraft).trim();
  if (!textToSend) {
    throw new Error('Le texte de réponse est vide.');
  }

  let deliveryStatus = 'Journalisé localement (configurez RESEND_API_KEY ou WHATSAPP_CLOUD_TOKEN pour expédition externe directe)';
  let externalMessageId = '';

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const waToken = (process.env.WHATSAPP_CLOUD_TOKEN || '').trim();
  const waPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();

  if (current.channel === 'email' && resendKey && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(current.senderContact)) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: (process.env.RESEND_FROM_EMAIL || 'Himara Group <onboarding@resend.dev>').trim(),
        to: [current.senderContact],
        reply_to: ctx.officialAdminEmail,
        subject: current.subject.startsWith('Re:') ? current.subject : `Re: ${current.subject}`,
        text: textToSend,
      }),
    });
    const resData = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
    if (resp.ok) {
      deliveryStatus = 'Envoyé par e-mail via Resend';
      externalMessageId = resData.id || '';
    } else {
      deliveryStatus = `Erreur Resend (${resp.status}) : ${resData.message || resp.statusText}`;
    }
  } else if (current.channel === 'whatsapp' && waToken && waPhoneId && current.senderContact.replace(/\D/g, '').length >= 8) {
    const cleanPhone = current.senderContact.replace(/\D/g, '');
    const resp = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${waToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body: textToSend.slice(0, 4000) },
      }),
    });
    const waData = (await resp.json().catch(() => ({}))) as { messages?: Array<{ id?: string }> };
    if (resp.ok) {
      deliveryStatus = 'Envoyé via WhatsApp Business Cloud API';
      externalMessageId = waData.messages?.[0]?.id || '';
    } else {
      deliveryStatus = `Erreur WhatsApp Cloud API (${resp.status})`;
    }
  } else {
    const fallbackDispatch = await ctx.dispatchExternalComms({
      channel: current.channel === 'whatsapp' ? 'whatsapp' : 'email',
      severity: 'info',
      subject: `[Validation Communication AI] ${current.subject} -> ${current.senderContact}`,
      message: textToSend,
      actor: input.approvedBy,
    });
    deliveryStatus = fallbackDispatch.deliveryStatus;
    externalMessageId = fallbackDispatch.id;
  }

  const nowIso = new Date().toISOString();
  const updated: CommsInboxMessage = {
    ...current,
    aiDraft: textToSend,
    approvalStatus: 'approuve_envoye',
    approvedBy: input.approvedBy,
    approvedAt: nowIso,
    externalMessageId,
    updatedAt: nowIso,
  };
  list[idx] = updated;
  writeJsonList(ctx, 'himara-comms-inbox.json', list);

  if (ctx.pgPool) {
    try {
      await ctx.pgPool.query(
        `UPDATE comms_messages SET ai_draft = $1, approval_status = $2, approved_by = $3, approved_at = $4, external_message_id = $5, updated_at = $6 WHERE id = $7`,
        [textToSend, updated.approvalStatus, updated.approvedBy, updated.approvedAt, externalMessageId, nowIso, id]
      );
    } catch {
      // Fallback JSON actif
    }
  }

  return { message: updated, deliveryStatus };
}

export function getCommsDashboardSummary(ctx: OpsContext) {
  const messages = listCommsInbox(ctx);
  return {
    totalMessages: messages.length,
    pendingApprovalCount: messages.filter((m) => m.approvalStatus === 'en_attente_validation' || m.approvalStatus === 'recu').length,
    approvedSentCount: messages.filter((m) => m.approvalStatus === 'approuve_envoye').length,
    urgentCount: messages.filter((m) => m.priority === 'urgente').length,
    byChannel: {
      email: messages.filter((m) => m.channel === 'email').length,
      whatsapp: messages.filter((m) => m.channel === 'whatsapp').length,
      web: messages.filter((m) => m.channel === 'web').length,
      sms: messages.filter((m) => m.channel === 'sms').length,
    },
    messages: messages.slice(0, 60),
  };
}

// ===========================================================================
// WEBMASTER AI HELPERS (AVEC PROTECTION SSRF STRICTE)
// ===========================================================================
function isPrivateOrForbiddenIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm === '::1' || norm === '::' || norm.startsWith('fe80:') || norm.startsWith('fc') || norm.startsWith('fd')) {
      return true;
    }
    if (norm.startsWith('::ffff:')) {
      return isPrivateOrForbiddenIp(norm.replace('::ffff:', ''));
    }
    return false;
  }
  return true;
}

export async function validateSafeExternalWebUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Seuls les protocoles http:// et https:// sont autorisés.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Hôte local ou interne interdit par la sécurité SSRF.');
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrForbiddenIp(hostname)) {
      throw new Error('Adresse IP privée ou réservée interdite.');
    }
    return parsed;
  }
  const resolved = await dns.lookup(hostname, { all: true });
  if (!resolved.length || resolved.some((entry) => isPrivateOrForbiddenIp(entry.address))) {
    throw new Error('Résolution DNS bloquée : adresse privée ou non routable.');
  }
  return parsed;
}

function checkTlsCertificate(hostname: string, port = 443): Promise<{ ok: boolean; detail: string }> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: hostname, port, servername: hostname, timeout: 4500 },
      () => {
        const cert = socket.getPeerCertificate();
        const authorized = socket.authorized;
        const validTo = cert?.valid_to || '';
        socket.end();
        resolve({
          ok: authorized,
          detail: validTo ? `SSL valide jusqu’au ${validTo}` : authorized ? 'Certificat SSL valide' : 'Certificat non vérifié',
        });
      }
    );
    socket.on('error', (err) => {
      resolve({ ok: false, detail: `Erreur TLS : ${err.message}` });
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve({ ok: false, detail: 'Délai TLS dépassé' });
    });
  });
}

export function listWebmasterSites(ctx: OpsContext): WebmasterSiteRecord[] {
  const seedUrl = (process.env.APP_URL || '').trim();
  const seed: WebmasterSiteRecord[] = seedUrl
    ? [
        {
          id: 'site-himara-main',
          name: 'Portail Principal Himara Render & Boutique',
          url: seedUrl,
          platform: 'himara_render',
          ownerName: 'Fabrice Mwepu',
          ownerEmail: ctx.officialAdminEmail,
          wordpressApiUrl: '',
          lastStatusCode: 200,
          lastLatencyMs: null,
          sslValid: seedUrl.startsWith('https://'),
          brokenLinksCount: 0,
          lastCheckedAt: null,
          healthState: 'inconnu',
          notes: 'Site principal configuré via APP_URL',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]
    : [];
  return readJsonList<WebmasterSiteRecord>(ctx.dataDir, 'himara-webmaster-sites.json', seed);
}

export function listWebmasterProjects(ctx: OpsContext): WebmasterProjectRecord[] {
  return readJsonList<WebmasterProjectRecord>(ctx.dataDir, 'himara-webmaster-projects.json', []);
}

export function listWebmasterChecks(ctx: OpsContext): WebmasterCheckRecord[] {
  return readJsonList<WebmasterCheckRecord>(ctx.dataDir, 'himara-webmaster-checks.json', []);
}

export async function addWebmasterSite(
  ctx: OpsContext,
  input: {
    name: string;
    url: string;
    platform?: WebmasterSiteRecord['platform'];
    ownerName?: string;
    ownerEmail?: string;
    wordpressApiUrl?: string;
    notes?: string;
  }
): Promise<WebmasterSiteRecord> {
  const safeUrl = await validateSafeExternalWebUrl(input.url);
  const nowIso = new Date().toISOString();
  const record: WebmasterSiteRecord = {
    id: `WEB-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    name: input.name.trim().slice(0, 120),
    url: safeUrl.toString(),
    platform: input.platform || 'web',
    ownerName: (input.ownerName || '').trim().slice(0, 100),
    ownerEmail: (input.ownerEmail || '').trim().slice(0, 140),
    wordpressApiUrl: (input.wordpressApiUrl || '').trim().slice(0, 300),
    lastStatusCode: null,
    lastLatencyMs: null,
    sslValid: safeUrl.protocol === 'https:',
    brokenLinksCount: 0,
    lastCheckedAt: null,
    healthState: 'inconnu',
    notes: (input.notes || '').trim().slice(0, 600),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const sites = listWebmasterSites(ctx);
  sites.unshift(record);
  writeJsonList(ctx, 'himara-webmaster-sites.json', sites);

  if (ctx.pgPool) {
    try {
      await ctx.pgPool.query(
        `INSERT INTO webmaster_sites (id, name, url, platform, owner_name, owner_email, wordpress_api_url, ssl_valid, health_state, notes, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          record.id,
          record.name,
          record.url,
          record.platform,
          record.ownerName,
          record.ownerEmail,
          record.wordpressApiUrl,
          record.sslValid,
          record.healthState,
          record.notes,
          record.createdAt,
          record.updatedAt,
        ]
      );
    } catch {
      // Fallback JSON actif
    }
  }
  return record;
}

export async function runLiveWebmasterSiteCheck(
  ctx: OpsContext,
  siteId: string
): Promise<{ site: WebmasterSiteRecord; check: WebmasterCheckRecord; aiAdvice?: string }> {
  const sites = listWebmasterSites(ctx);
  const idx = sites.findIndex((s) => s.id === siteId);
  if (idx === -1) {
    throw new Error('Site web introuvable dans Webmaster AI.');
  }
  const site = sites[idx];
  const parsedUrl = await validateSafeExternalWebUrl(site.url);

  const startedAt = Date.now();
  let httpStatus: number | null = null;
  let seoTitle = '';
  const brokenLinks: string[] = [];
  let sslOk = parsedUrl.protocol === 'https:';
  let tlsDetail = sslOk ? 'HTTPS actif' : 'HTTP non chiffré (HTTPS recommandé)';

  if (parsedUrl.protocol === 'https:') {
    const tlsRes = await checkTlsCertificate(parsedUrl.hostname, Number(parsedUrl.port) || 443);
    sslOk = tlsRes.ok;
    tlsDetail = tlsRes.detail;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(parsedUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: { 'User-Agent': 'HimaraWebmasterAI/1.0 (+https://himaragroup.org)' },
    });
    clearTimeout(timer);
    httpStatus = resp.status;
    const html = (await resp.text()).slice(0, 250_000);
    const titleMatch = html.match(/<title[^>]*>([^<]{1,160})<\/title>/i);
    seoTitle = titleMatch ? titleMatch[1].trim() : '';

    // Vérification rapide jusqu'à 6 liens internes du même domaine
    const hrefMatches = Array.from(html.matchAll(/href=["']([^"'#]+)["']/gi))
      .map((m) => m[1])
      .filter((h) => h.startsWith('/') || h.startsWith(parsedUrl.origin))
      .slice(0, 6);

    for (const href of hrefMatches) {
      try {
        const linkUrl = new URL(href, parsedUrl.origin);
        if (linkUrl.origin !== parsedUrl.origin) continue;
        const linkCtrl = new AbortController();
        const t2 = setTimeout(() => linkCtrl.abort(), 3500);
        const lResp = await fetch(linkUrl.toString(), {
          method: 'HEAD',
          redirect: 'manual',
          signal: linkCtrl.signal,
        });
        clearTimeout(t2);
        if (lResp.status >= 400) {
          brokenLinks.push(`${linkUrl.pathname} (HTTP ${lResp.status})`);
        }
      } catch {
        // Ignorer timeout ponctuel sur un sous-lien
      }
    }
  } catch (err) {
    httpStatus = 0;
    brokenLinks.push(err instanceof Error ? err.message : 'Erreur réseau');
  }

  const latencyMs = Date.now() - startedAt;
  const nowIso = new Date().toISOString();
  const healthState: WebmasterSiteRecord['healthState'] =
    httpStatus !== null && httpStatus >= 200 && httpStatus < 400 && sslOk && brokenLinks.length === 0
      ? 'sain'
      : httpStatus === 0 || (httpStatus !== null && httpStatus >= 500)
        ? 'hors_ligne'
        : 'degrade';

  const summary = `HTTP ${httpStatus ?? 'N/A'} · ${latencyMs} ms · ${tlsDetail}${seoTitle ? ` · Titre: ${seoTitle}` : ''} · ${brokenLinks.length} lien(s) en erreur`;

  const updatedSite: WebmasterSiteRecord = {
    ...site,
    lastStatusCode: httpStatus,
    lastLatencyMs: latencyMs,
    sslValid: sslOk,
    brokenLinksCount: brokenLinks.length,
    lastCheckedAt: nowIso,
    healthState,
    updatedAt: nowIso,
  };
  sites[idx] = updatedSite;
  writeJsonList(ctx, 'himara-webmaster-sites.json', sites);

  const checkRec: WebmasterCheckRecord = {
    id: `CHK-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    siteId: site.id,
    checkedAt: nowIso,
    httpStatus,
    latencyMs,
    sslOk,
    seoTitle,
    brokenLinks,
    summary,
  };
  const checks = listWebmasterChecks(ctx);
  checks.unshift(checkRec);
  writeJsonList(ctx, 'himara-webmaster-checks.json', checks.slice(0, 200));

  let aiAdvice: string | undefined;
  if (healthState !== 'sain') {
    try {
      const res = await runQuickStructuredAiPrompt(ctx, {
        agentName: 'Mr Kwiti Innovation',
        routeName: '/api/webmaster/sites/check',
        systemInstruction: MR_KWITI_PROMPT_INNOVATION,
        userPrompt: `Diagnostic Webmaster réel sur ${site.name} (${site.url}) : ${summary}. Liens/erreurs détectés : ${brokenLinks.join(', ') || 'aucun'}. Donne un rapport court en 4 actions concrètes pour corriger l'anomalie.`,
      });
      aiAdvice = res.text;
    } catch {
      // Ne pas bloquer le résultat du check HTTP
    }
  }

  return { site: updatedSite, check: checkRec, aiAdvice };
}

export function upsertWebmasterProject(
  ctx: OpsContext,
  input: Partial<WebmasterProjectRecord> & { clientName: string; projectName: string },
  actor: string
): WebmasterProjectRecord {
  const projects = listWebmasterProjects(ctx);
  const nowIso = new Date().toISOString();
  const existingIdx = input.id ? projects.findIndex((p) => p.id === input.id) : -1;

  if (existingIdx !== -1) {
    const prev = projects[existingIdx];
    const next: WebmasterProjectRecord = {
      ...prev,
      clientName: input.clientName.trim().slice(0, 120) || prev.clientName,
      clientContact: (input.clientContact ?? prev.clientContact).trim().slice(0, 120),
      projectName: input.projectName.trim().slice(0, 140) || prev.projectName,
      domainName: (input.domainName ?? prev.domainName).trim().slice(0, 140),
      specifications: (input.specifications ?? prev.specifications).trim().slice(0, 3000),
      progressPct:
        typeof input.progressPct === 'number'
          ? Math.max(0, Math.min(100, Math.round(input.progressPct)))
          : prev.progressPct,
      status: input.status || prev.status,
      incidentsNotes: (input.incidentsNotes ?? prev.incidentsNotes).trim().slice(0, 1500),
      dueDate: (input.dueDate ?? prev.dueDate).trim().slice(0, 40),
      pendingHumanApproval:
        typeof input.pendingHumanApproval === 'boolean'
          ? input.pendingHumanApproval
          : prev.pendingHumanApproval,
      approvalActionSummary: (input.approvalActionSummary ?? prev.approvalActionSummary).trim().slice(0, 400),
      interventionsLog: [
        { date: nowIso, summary: `Mise à jour projet (${input.progressPct ?? prev.progressPct} %)`, actor },
        ...prev.interventionsLog,
      ].slice(0, 30),
      updatedAt: nowIso,
    };
    projects[existingIdx] = next;
    writeJsonList(ctx, 'himara-webmaster-projects.json', projects);
    return next;
  }

  const created: WebmasterProjectRecord = {
    id: `PRJ-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    clientName: input.clientName.trim().slice(0, 120),
    clientContact: (input.clientContact || '').trim().slice(0, 120),
    projectName: input.projectName.trim().slice(0, 140),
    domainName: (input.domainName || '').trim().slice(0, 140),
    specifications: (input.specifications || '').trim().slice(0, 3000),
    progressPct: typeof input.progressPct === 'number' ? Math.max(0, Math.min(100, Math.round(input.progressPct))) : 10,
    status: input.status || 'en_cours',
    incidentsNotes: (input.incidentsNotes || '').trim().slice(0, 1500),
    interventionsLog: [{ date: nowIso, summary: 'Projet ouvert dans Himara Webmaster AI', actor }],
    dueDate: (input.dueDate || '').trim().slice(0, 40),
    pendingHumanApproval: Boolean(input.pendingHumanApproval),
    approvalActionSummary: (input.approvalActionSummary || '').trim().slice(0, 400),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  projects.unshift(created);
  writeJsonList(ctx, 'himara-webmaster-projects.json', projects);
  return created;
}

export function getWebmasterDashboardSummary(ctx: OpsContext) {
  const sites = listWebmasterSites(ctx);
  const projects = listWebmasterProjects(ctx);
  const checks = listWebmasterChecks(ctx);
  return {
    sitesCount: sites.length,
    healthySitesCount: sites.filter((s) => s.healthState === 'sain').length,
    alertSitesCount: sites.filter((s) => s.healthState === 'degrade' || s.healthState === 'hors_ligne').length,
    projectsCount: projects.length,
    pendingApprovalProjects: projects.filter((p) => p.pendingHumanApproval).length,
    sites,
    projects,
    recentChecks: checks.slice(0, 20),
  };
}

// ===========================================================================
// CUSTOMER CARE AI (CRM & TICKETS)
// ===========================================================================
export function listCrmCustomers(ctx: OpsContext): CrmCustomerRecord[] {
  return readJsonList<CrmCustomerRecord>(ctx.dataDir, 'himara-crm-customers.json', []);
}

export function listCrmTickets(ctx: OpsContext): CrmTicketRecord[] {
  return readJsonList<CrmTicketRecord>(ctx.dataDir, 'himara-crm-tickets.json', []);
}

export async function createOrUpdateCrmTicketWithAi(
  ctx: OpsContext,
  input: {
    customerName: string;
    customerContact: string;
    channel?: string;
    category?: string;
    subject: string;
    message: string;
  }
): Promise<CrmTicketRecord> {
  const nowIso = new Date().toISOString();
  const startedAt = Date.now();
  const customers = listCrmCustomers(ctx);
  const cleanContact = input.customerContact.trim().toLowerCase();
  let customer = customers.find(
    (c) =>
      (cleanContact && (c.email.toLowerCase() === cleanContact || c.phone.toLowerCase() === cleanContact)) ||
      c.fullName.toLowerCase() === input.customerName.trim().toLowerCase()
  );

  if (!customer) {
    customer = {
      id: `CUS-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      fullName: input.customerName.trim().slice(0, 100) || 'Client Himara',
      email: cleanContact.includes('@') ? cleanContact.slice(0, 140) : '',
      phone: !cleanContact.includes('@') ? input.customerContact.trim().slice(0, 40) : '',
      company: '',
      preferredChannel: input.channel || 'web',
      language: 'Français',
      loyaltyTier: 'standard',
      notes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    customers.unshift(customer);
    writeJsonList(ctx, 'himara-crm-customers.json', customers.slice(0, 500));
  }

  const lower = `${input.subject} ${input.message}`.toLowerCase();
  const needsImmediateEscalation =
    /remboursement|arnaque|fraude|double débit|menace|avocat|plainte|piraté/.test(lower);
  const priority: CrmTicketRecord['priority'] = needsImmediateEscalation
    ? 'urgente'
    : /bloqué|paiement|urgent|panne/.test(lower)
      ? 'haute'
      : 'normale';

  const messages: CrmTicketRecord['messages'] = [
    { sender: 'client', text: input.message.trim().slice(0, 3000), at: nowIso },
  ];

  let status: CrmTicketRecord['status'] = needsImmediateEscalation ? 'escalade_humain' : 'ouvert';
  let aiSummary = '';
  let escalationReason = needsImmediateEscalation
    ? 'Cas sensible (financier, fraude ou litige) escaladé automatiquement vers l’Administrateur.'
    : '';

  try {
    const aiRes = await runQuickStructuredAiPrompt(ctx, {
      agentName: 'Mr Kwiti Assistance clientèle',
      routeName: '/api/crm/tickets',
      systemInstruction: MR_KWITI_PROMPT_SUPPORT,
      userPrompt: `Client : ${customer.fullName} (${input.customerContact})\nCanal : ${input.channel || 'web'}\nSujet : ${input.subject}\nMessage : ${input.message}\n\nApplique le protocole Customer Care et produis une première réponse claire, empathique et utile.`,
    });
    messages.push({ sender: 'ia', text: aiRes.text, at: new Date().toISOString() });
    aiSummary = `Prise en charge par ${aiRes.provider} (${aiRes.model}).`;
    if (!needsImmediateEscalation) status = 'ia_repondu';
  } catch {
    // Garder ticket ouvert même si l'IA est momentanément indisponible
  }

  const ticket: CrmTicketRecord = {
    id: `TKT-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    customerId: customer.id,
    customerName: customer.fullName,
    customerContact: input.customerContact.trim().slice(0, 140),
    channel: input.channel || 'web',
    category: input.category || 'assistance',
    priority,
    status,
    subject: input.subject.trim().slice(0, 160),
    messages,
    aiSummary,
    escalationReason,
    assignedTo: needsImmediateEscalation ? ctx.officialAdminEmail : 'Mr Kwiti Assistance clientèle',
    csatScore: null,
    firstResponseMs: Date.now() - startedAt,
    resolvedAt: null,
    createdAt: nowIso,
    updatedAt: new Date().toISOString(),
  };

  const tickets = listCrmTickets(ctx);
  tickets.unshift(ticket);
  writeJsonList(ctx, 'himara-crm-tickets.json', tickets.slice(0, 400));

  if (needsImmediateEscalation) {
    void ctx.dispatchExternalComms({
      channel: 'all',
      severity: 'warning',
      subject: `Escalade Customer Care (${ticket.id}) : ${ticket.subject}`,
      message: `Client : ${ticket.customerName} (${ticket.customerContact})\nCanal : ${ticket.channel}\nMotif : ${escalationReason}\nMessage : ${input.message}`,
      actor: 'Mr Kwiti Assistance clientèle',
      triggeredByAi: true,
    });
  }

  return ticket;
}

export function getCrmDashboardSummary(ctx: OpsContext) {
  const customers = listCrmCustomers(ctx);
  const tickets = listCrmTickets(ctx);
  const rated = tickets.filter((t) => typeof t.csatScore === 'number');
  const avgCsat =
    rated.length > 0
      ? Number((rated.reduce((sum, t) => sum + (t.csatScore || 0), 0) / rated.length).toFixed(2))
      : null;
  const responseTimes = tickets.map((t) => t.firstResponseMs).filter((n): n is number => typeof n === 'number' && n > 0);
  const avgResponseMs =
    responseTimes.length > 0
      ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
      : 0;

  return {
    customersCount: customers.length,
    ticketsCount: tickets.length,
    openTicketsCount: tickets.filter((t) => t.status === 'ouvert' || t.status === 'ia_repondu').length,
    escalatedCount: tickets.filter((t) => t.status === 'escalade_humain').length,
    resolvedCount: tickets.filter((t) => t.status === 'resolu' || t.status === 'ferme').length,
    avgCsat,
    avgFirstResponseMs: avgResponseMs,
    customers: customers.slice(0, 100),
    tickets: tickets.slice(0, 100),
  };
}

// ===========================================================================
// ESPACE CLIENT RENDER INDÉPENDANT (HORS FIREBASE / APK)
// ===========================================================================
function readRenderClientWorkspaces(ctx: OpsContext): Record<string, IndependentClientBundle> {
  const filePath = path.resolve(ctx.dataDir, 'himara-render-client-workspaces.json');
  try {
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, IndependentClientBundle>) : {};
  } catch {
    return {};
  }
}

function writeRenderClientWorkspaces(
  ctx: OpsContext,
  map: Record<string, IndependentClientBundle>
) {
  const filePath = path.resolve(ctx.dataDir, 'himara-render-client-workspaces.json');
  ctx.writeManagedFile(filePath, JSON.stringify(map, null, 2), 'himara-render-client-workspaces.json', 0o600);
}

export function ensureIndependentClientBundle(
  ctx: OpsContext,
  account: { id: string; name: string; email: string; phone: string }
): IndependentClientBundle {
  const map = readRenderClientWorkspaces(ctx);
  const nowIso = new Date().toISOString();
  if (!map[account.id]) {
    map[account.id] = {
      workspace: {
        uid: account.id,
        displayName: account.name || account.email.split('@')[0] || 'Client Himara',
        accountStatus: 'actif',
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      },
      privateProfile: {
        ownerId: account.id,
        email: account.email,
        phone: account.phone || '',
        companyName: '',
        countryCity: '',
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      },
      sites: [],
      domains: [],
      emails: [],
      orders: [],
      tickets: [],
    };
    writeRenderClientWorkspaces(ctx, map);
  }
  return map[account.id];
}

export function updateIndependentClientBundle(
  ctx: OpsContext,
  accountId: string,
  updater: (bundle: IndependentClientBundle) => IndependentClientBundle
): IndependentClientBundle {
  const map = readRenderClientWorkspaces(ctx);
  const current = map[accountId];
  if (!current) {
    throw new Error('Espace client introuvable.');
  }
  const updated = updater(current);
  map[accountId] = updated;
  writeRenderClientWorkspaces(ctx, map);

  if (ctx.pgPool) {
    void ctx.pgPool
      .query(
        `INSERT INTO render_client_workspaces (account_id, email, display_name, bundle_json, updated_at)
         VALUES ($1, $2, $3, $4::jsonb, NOW())
         ON CONFLICT (account_id)
         DO UPDATE SET email = EXCLUDED.email, display_name = EXCLUDED.display_name, bundle_json = EXCLUDED.bundle_json, updated_at = NOW()`,
        [accountId, updated.privateProfile.email, updated.workspace.displayName, JSON.stringify(updated)]
      )
      .catch(() => undefined);
  }

  return updated;
}
