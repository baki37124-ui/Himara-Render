import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Globe,
  Headphones,
  Lock,
  Mail,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  Wrench,
} from 'lucide-react';
import { DASHBOARD_AMBIENT_VIDEOS } from '../data/globalLanguagesAndCountries';
import { safeFetchJson } from '../utils/himaraHelpers';

interface CommsMessageItem {
  id: string;
  channel: 'email' | 'whatsapp' | 'web' | 'sms';
  senderName: string;
  senderContact: string;
  subject: string;
  body: string;
  category: string;
  priority: 'basse' | 'normale' | 'haute' | 'urgente';
  aiDraft: string;
  aiModel: string;
  approvalStatus: 'recu' | 'brouillon_ia' | 'en_attente_validation' | 'approuve_envoye' | 'rejete';
  createdAt: string;
}

interface CommsDashboardPayload {
  totalMessages: number;
  pendingApprovalCount: number;
  approvedSentCount: number;
  urgentCount: number;
  byChannel: { email: number; whatsapp: number; web: number; sms: number };
  messages: CommsMessageItem[];
}

interface WebmasterSiteItem {
  id: string;
  name: string;
  url: string;
  platform: string;
  lastStatusCode: number | null;
  lastLatencyMs: number | null;
  sslValid: boolean | null;
  brokenLinksCount: number;
  lastCheckedAt: string | null;
  healthState: 'sain' | 'degrade' | 'hors_ligne' | 'inconnu';
}

interface WebmasterProjectItem {
  id: string;
  clientName: string;
  projectName: string;
  domainName: string;
  progressPct: number;
  status: string;
  pendingHumanApproval: boolean;
  approvalActionSummary: string;
}

interface WebmasterDashboardPayload {
  sitesCount: number;
  healthySitesCount: number;
  alertSitesCount: number;
  projectsCount: number;
  pendingApprovalProjects: number;
  sites: WebmasterSiteItem[];
  projects: WebmasterProjectItem[];
}

interface CrmTicketItem {
  id: string;
  customerName: string;
  customerContact: string;
  channel: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  messages: Array<{ sender: 'client' | 'ia' | 'admin'; text: string; at: string }>;
  escalationReason: string;
  csatScore: number | null;
  createdAt: string;
}

interface CrmDashboardPayload {
  customersCount: number;
  ticketsCount: number;
  openTicketsCount: number;
  escalatedCount: number;
  resolvedCount: number;
  avgCsat: number | null;
  avgFirstResponseMs: number;
  tickets: CrmTicketItem[];
}

interface AiProviderReportPayload {
  selectedPreference: 'auto' | 'gemini' | 'openrouter' | 'openai' | 'groq' | 'custom';
  activeBackend: { id: string; name: string; model: string };
  providers: Array<{ id: string; label: string; configured: boolean; model?: string | null }>;
  quotas: {
    dailyLimit: number;
    todayRequests: number;
    remainingToday: number;
    monthlyBudgetUsd: number;
    monthRequests: number;
    monthTokens: number;
    monthCostUsd: number;
    quotaExceeded: boolean;
  };
}

interface MrKwitiOperationsDashboardProps {
  isAdminAuthenticated: boolean;
  adminSessionToken?: string;
  onNavigateAdmin?: () => void;
}

type OpsTab = 'intake' | 'messagerie' | 'innovation' | 'assistance' | 'provider';

export function MrKwitiOperationsDashboard({
  isAdminAuthenticated,
  adminSessionToken = '',
  onNavigateAdmin,
}: MrKwitiOperationsDashboardProps) {
  const [activeTab, setActiveTab] = useState<OpsTab>(
    isAdminAuthenticated ? 'messagerie' : 'intake'
  );
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Dashboards Admin
  const [commsData, setCommsData] = useState<CommsDashboardPayload | null>(null);
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [webmasterData, setWebmasterData] = useState<WebmasterDashboardPayload | null>(null);
  const [crmData, setCrmData] = useState<CrmDashboardPayload | null>(null);
  const [providerData, setProviderData] = useState<AiProviderReportPayload | null>(null);
  const [siteAuditAdvice, setSiteAuditAdvice] = useState<string>('');
  const [adminReplyInputs, setAdminReplyInputs] = useState<Record<string, string>>({});

  // Formulaires Admin Webmaster
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteUrl, setNewSiteUrl] = useState('');
  const [newSitePlatform, setNewSitePlatform] = useState('himara_render');
  const [newProjClient, setNewProjClient] = useState('');
  const [newProjName, setNewProjName] = useState('');
  const [newProjDomain, setNewProjDomain] = useState('');

  // Formulaires Publics (Communication AI + Customer Care AI)
  const [intakeMode, setIntakeMode] = useState<'comms' | 'ticket'>('ticket');
  const [intakeChannel, setIntakeChannel] = useState<'web' | 'email' | 'whatsapp'>('web');
  const [intakeName, setIntakeName] = useState('');
  const [intakeContact, setIntakeContact] = useState('');
  const [intakeCategory, setIntakeCategory] = useState('assistance');
  const [intakeSubject, setIntakeSubject] = useState('');
  const [intakeBody, setIntakeBody] = useState('');
  const [intakeBusy, setIntakeBusy] = useState(false);
  const [createdTicketResult, setCreatedTicketResult] = useState<CrmTicketItem | null>(null);
  const [csatSubmitting, setCsatSubmitting] = useState(false);

  const authHeaders = (): Record<string, string> => {
    const h: Record<string, string> = {};
    if (adminSessionToken) {
      h.Authorization = `Bearer ${adminSessionToken}`;
    }
    return h;
  };

  const loadAdminDashboards = async () => {
    if (!isAdminAuthenticated || !adminSessionToken) return;
    setLoading(true);
    const headers = authHeaders();
    const [commsRes, webRes, crmRes, provRes] = await Promise.all([
      safeFetchJson<{ ok?: boolean } & CommsDashboardPayload>('/api/comms/dashboard', { headers }, 0),
      safeFetchJson<{ ok?: boolean } & WebmasterDashboardPayload>('/api/webmaster/dashboard', { headers }, 0),
      safeFetchJson<{ ok?: boolean } & CrmDashboardPayload>('/api/crm/dashboard', { headers }, 0),
      safeFetchJson<{ ok?: boolean } & AiProviderReportPayload>('/api/admin/ai-provider', { headers }, 0),
    ]);
    if (commsRes.ok && commsRes.data) setCommsData(commsRes.data);
    if (webRes.ok && webRes.data) setWebmasterData(webRes.data);
    if (crmRes.ok && crmRes.data) setCrmData(crmRes.data);
    if (provRes.ok && provRes.data) setProviderData(provRes.data);
    setLoading(false);
  };

  useEffect(() => {
    if (isAdminAuthenticated && adminSessionToken) {
      void loadAdminDashboards();
    }
  }, [isAdminAuthenticated, adminSessionToken]);

  const handlePublicIntakeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIntakeBusy(true);
    try {
      if (intakeMode === 'comms') {
        const res = await safeFetchJson<{ ok?: boolean; record?: CommsMessageItem; error?: string }>(
          '/api/comms/inbox',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              channel: intakeChannel,
              senderName: intakeName || 'Client Himara',
              senderContact: intakeContact,
              subject: intakeSubject,
              body: intakeBody,
              autoDraftWithAi: true,
            }),
          },
          0
        );
        if (!res.ok || !res.data?.record) {
          setFeedback({ type: 'err', text: res.errorMessage || 'Envoi impossible.' });
        } else {
          setFeedback({
            type: 'ok',
            text: `Message ${res.data.record.id} enregistré chez Mr Kwiti Messagerie (priorité : ${res.data.record.priority}). Un brouillon IA a été préparé pour validation humaine.`,
          });
          setIntakeSubject('');
          setIntakeBody('');
          if (isAdminAuthenticated) void loadAdminDashboards();
        }
      } else {
        const res = await safeFetchJson<{ ok?: boolean; ticket?: CrmTicketItem; error?: string }>(
          '/api/crm/tickets',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              customerName: intakeName,
              customerContact: intakeContact,
              channel: intakeChannel,
              category: intakeCategory,
              subject: intakeSubject,
              message: intakeBody,
            }),
          },
          0
        );
        if (!res.ok || !res.data?.ticket) {
          setFeedback({ type: 'err', text: res.errorMessage || 'Création du ticket impossible.' });
        } else {
          setCreatedTicketResult(res.data.ticket);
          setFeedback({
            type: 'ok',
            text: `Ticket CRM ${res.data.ticket.id} ouvert et pris en charge par Mr Kwiti Assistance clientèle.`,
          });
          setIntakeSubject('');
          setIntakeBody('');
          if (isAdminAuthenticated) void loadAdminDashboards();
        }
      }
    } finally {
      setIntakeBusy(false);
    }
  };

  const handleRateTicket = async (ticketId: string, score: number) => {
    setCsatSubmitting(true);
    const res = await safeFetchJson<{ ok?: boolean; ticket?: CrmTicketItem }>(
      `/api/crm/tickets/${encodeURIComponent(ticketId)}/rate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score }),
      },
      0
    );
    setCsatSubmitting(false);
    if (res.ok && res.data?.ticket) {
      setCreatedTicketResult(res.data.ticket);
      setFeedback({ type: 'ok', text: `Merci ! Note CSAT ${score}/5 enregistrée.` });
    }
  };

  return (
    <div className="rounded-xl himara-panel-motion border border-[#D4A537]/45 overflow-hidden shadow-sm">
      <div className="relative overflow-hidden bg-[#0D2219] text-white px-5 py-4">
        <video
          src={DASHBOARD_AMBIENT_VIDEOS[0].src}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(120deg, rgba(8, 28, 20, 0.88) 0%, rgba(17, 59, 43, 0.78) 100%)',
          }}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-[#D4A537] flex items-center gap-2">
              <Activity className="w-4 h-4" />
              <span>Centre Opérationnel 24/7 des 3 IA Mr Kwiti · Himara Render</span>
            </div>
            <p className="text-[11px] text-[#DCE3DC] mt-0.5">
              Mr Kwiti Messagerie (Communication AI) · Mr Kwiti Innovation (Webmaster AI) · Mr Kwiti
              Assistance clientèle (Customer Care CRM)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdminAuthenticated ? (
              <button
                type="button"
                onClick={() => void loadAdminDashboards()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Actualiser
              </button>
            ) : (
              onNavigateAdmin && (
                <button
                  type="button"
                  onClick={onNavigateAdmin}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Connexion Admin (Validation &amp; CRM)
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Onglets */}
      <div className="px-5 py-3 border-b border-[#17231D]/10 dark:border-white/10 flex flex-wrap gap-2">
        {[
          { id: 'intake' as const, label: 'Déposer message / Ticket client', icon: Send, adminOnly: false },
          { id: 'messagerie' as const, label: 'Mr Kwiti Messagerie', icon: Mail, adminOnly: true },
          { id: 'innovation' as const, label: 'Mr Kwiti Innovation', icon: Wrench, adminOnly: true },
          { id: 'assistance' as const, label: 'Mr Kwiti Assistance clientèle', icon: Headphones, adminOnly: true },
          { id: 'provider' as const, label: 'Fournisseur IA & Quotas', icon: Cpu, adminOnly: true },
        ].map((t) => {
          if (t.adminOnly && !isAdminAuthenticated) return null;
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                active
                  ? 'bg-[#113B2B] text-[#D4A537] dark:bg-[#D4A537] dark:text-[#17231D]'
                  : 'bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 text-[#17231D] dark:text-[#DCE3DC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`mx-5 mt-4 rounded-xl px-4 py-3 text-xs border flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-[#113B2B] text-[#F4F3EB] border-[#D4A537]/60'
              : 'bg-red-950/90 text-red-100 border-red-400/50'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#D4A537] shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-300 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="p-5 space-y-5">
        {/* 1. GUICHET PUBLIC (COMMUNICATION AI / TICKET CRM) */}
        {activeTab === 'intake' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setIntakeMode('ticket')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  intakeMode === 'ticket'
                    ? 'bg-[#D4A537] text-[#17231D]'
                    : 'border border-[#D4A537]/40 text-[#4F5B53] dark:text-[#B4BEB7]'
                }`}
              >
                Ouvrir un ticket CRM (Mr Kwiti Assistance clientèle)
              </button>
              <button
                type="button"
                onClick={() => setIntakeMode('comms')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  intakeMode === 'comms'
                    ? 'bg-[#D4A537] text-[#17231D]'
                    : 'border border-[#D4A537]/40 text-[#4F5B53] dark:text-[#B4BEB7]'
                }`}
              >
                Correspondance officielle / Devis (Mr Kwiti Messagerie)
              </button>
            </div>

            <form onSubmit={handlePublicIntakeSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                required
                value={intakeName}
                onChange={(e) => setIntakeName(e.target.value)}
                placeholder="Votre nom complet *"
                className="min-h-[40px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
              />
              <input
                type="text"
                required
                value={intakeContact}
                onChange={(e) => setIntakeContact(e.target.value)}
                placeholder="E-mail ou téléphone WhatsApp (+243…) *"
                className="min-h-[40px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
              />
              <select
                value={intakeChannel}
                onChange={(e) => setIntakeChannel(e.target.value as 'web' | 'email' | 'whatsapp')}
                className="min-h-[40px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
              >
                <option value="web">Canal : Portail Web / APK</option>
                <option value="whatsapp">Canal : WhatsApp</option>
                <option value="email">Canal : E-mail</option>
              </select>
              {intakeMode === 'ticket' ? (
                <select
                  value={intakeCategory}
                  onChange={(e) => setIntakeCategory(e.target.value)}
                  className="min-h-[40px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
                >
                  <option value="assistance">Assistance technique</option>
                  <option value="domaine">Nom de domaine &amp; DNS</option>
                  <option value="site">Site web &amp; hébergement</option>
                  <option value="paiement">Paiement &amp; reçu QR</option>
                  <option value="reclamation">Réclamation</option>
                </select>
              ) : (
                <div className="flex items-center px-3 rounded-lg border border-[#D4A537]/30 text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">
                  Validation humaine Administrateur avant tout envoi externe
                </div>
              )}
              <input
                type="text"
                required
                value={intakeSubject}
                onChange={(e) => setIntakeSubject(e.target.value)}
                placeholder="Objet de votre demande *"
                className="sm:col-span-2 min-h-[40px] px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
              />
              <textarea
                required
                rows={3}
                value={intakeBody}
                onChange={(e) => setIntakeBody(e.target.value)}
                placeholder="Décrivez votre besoin en détail…"
                className="sm:col-span-2 p-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
              />
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={intakeBusy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {intakeBusy
                      ? 'Traitement par Mr Kwiti…'
                      : intakeMode === 'ticket'
                        ? 'Ouvrir le ticket CRM'
                        : 'Soumettre à Mr Kwiti Messagerie'}
                  </span>
                </button>
              </div>
            </form>

            {createdTicketResult && (
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/50 p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#113B2B] dark:text-[#D4A537]">
                    Ticket {createdTicketResult.id} · Statut : {createdTicketResult.status}
                  </span>
                  <span className="font-mono text-[11px]">Priorité : {createdTicketResult.priority}</span>
                </div>
                {createdTicketResult.escalationReason && (
                  <div className="rounded-lg bg-amber-950/60 border border-amber-400/50 text-amber-100 p-2.5">
                    {createdTicketResult.escalationReason}
                  </div>
                )}
                {createdTicketResult.messages
                  .filter((m) => m.sender === 'ia')
                  .map((m, idx) => (
                    <div key={idx} className="whitespace-pre-wrap leading-relaxed">
                      <strong className="text-[#113B2B] dark:text-[#D4A537] block mb-1">
                        Réponse immédiate Mr Kwiti Assistance clientèle :
                      </strong>
                      {m.text}
                    </div>
                  ))}
                <div className="pt-2 border-t border-[#17231D]/10 dark:border-white/10 flex flex-wrap items-center gap-2">
                  <span>Évaluez cette prise en charge (CSAT) :</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      disabled={csatSubmitting}
                      onClick={() => void handleRateTicket(createdTicketResult.id, star)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer ${
                        createdTicketResult.csatScore === star
                          ? 'bg-[#D4A537] text-[#17231D] border-[#D4A537]'
                          : 'border-[#D4A537]/40 hover:border-[#D4A537]'
                      }`}
                    >
                      <Star className="w-3 h-3" />
                      {star}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. ADMIN — MR KWITI MESSAGERIE (COMMUNICATION AI) */}
        {activeTab === 'messagerie' && isAdminAuthenticated && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Messages reçus</div>
                <div className="text-lg font-bold">{commsData?.totalMessages ?? 0}</div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">À valider</div>
                <div className="text-lg font-bold text-[#D4A537]">{commsData?.pendingApprovalCount ?? 0}</div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Approuvés &amp; envoyés</div>
                <div className="text-lg font-bold">{commsData?.approvedSentCount ?? 0}</div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Urgences</div>
                <div className="text-lg font-bold text-red-500">{commsData?.urgentCount ?? 0}</div>
              </div>
            </div>

            {!commsData || commsData.messages.length === 0 ? (
              <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                Aucun message entrant dans la file Communication AI pour le moment.
              </p>
            ) : (
              <div className="space-y-3">
                {commsData.messages.slice(0, 20).map((msg) => {
                  const editedDraft = draftEdits[msg.id] ?? msg.aiDraft;
                  return (
                    <div
                      key={msg.id}
                      className="rounded-xl himara-panel-soft-motion border border-[#17231D]/15 dark:border-white/15 p-4 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold">
                          {msg.senderName} ({msg.senderContact || 'N/C'}) ·{' '}
                          <span className="uppercase font-mono text-[#D4A537]">{msg.channel}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span>Priorité : {msg.priority}</span>
                          <span>· Statut : {msg.approvalStatus}</span>
                        </div>
                      </div>
                      <div className="font-semibold text-[#113B2B] dark:text-[#D4A537]">
                        {msg.subject}
                      </div>
                      <p className="text-[#4F5B53] dark:text-[#CFCBC0] whitespace-pre-wrap">{msg.body}</p>
                      <textarea
                        rows={3}
                        value={editedDraft}
                        onChange={(e) =>
                          setDraftEdits((prev) => ({ ...prev, [msg.id]: e.target.value }))
                        }
                        placeholder="Brouillon de réponse Mr Kwiti Messagerie…"
                        className="w-full p-2.5 rounded-lg bg-[#FAF9F4] dark:bg-[#0D1612] border border-[#D4A537]/35 text-xs"
                      />
                      {msg.approvalStatus !== 'approuve_envoye' && msg.approvalStatus !== 'rejete' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await safeFetchJson<{ ok?: boolean; deliveryStatus?: string; error?: string }>(
                                `/api/comms/inbox/${encodeURIComponent(msg.id)}/approve-send`,
                                {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json', ...authHeaders() },
                                  body: JSON.stringify({ draft: editedDraft }),
                                },
                                0
                              );
                              if (res.ok) {
                                setFeedback({
                                  type: 'ok',
                                  text: `${msg.id} validé : ${res.data?.deliveryStatus || 'envoyé.'}`,
                                });
                                void loadAdminDashboards();
                              } else {
                                setFeedback({ type: 'err', text: res.errorMessage || 'Échec.' });
                              }
                            }}
                            className="px-4 py-1.5 rounded-full bg-[#113B2B] text-[#D4A537] font-bold cursor-pointer"
                          >
                            Approuver &amp; Envoyer
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await safeFetchJson(
                                `/api/comms/inbox/${encodeURIComponent(msg.id)}/reject`,
                                { method: 'POST', headers: authHeaders() },
                                0
                              );
                              if (res.ok) void loadAdminDashboards();
                            }}
                            className="px-4 py-1.5 rounded-full border border-red-400 text-red-600 dark:text-red-300 font-semibold cursor-pointer"
                          >
                            Rejeter
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 3. ADMIN — MR KWITI INNOVATION (WEBMASTER AI) */}
        {activeTab === 'innovation' && isAdminAuthenticated && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Sites surveillés</div>
                <div className="text-lg font-bold">{webmasterData?.sitesCount ?? 0}</div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Sites sains</div>
                <div className="text-lg font-bold text-emerald-500">{webmasterData?.healthySitesCount ?? 0}</div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Alertes HTTP/SSL</div>
                <div className="text-lg font-bold text-amber-500">{webmasterData?.alertSitesCount ?? 0}</div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Projets web</div>
                <div className="text-lg font-bold">{webmasterData?.projectsCount ?? 0}</div>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await safeFetchJson<{ ok?: boolean; error?: string }>(
                  '/api/webmaster/sites',
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders() },
                    body: JSON.stringify({
                      name: newSiteName,
                      url: newSiteUrl,
                      platform: newSitePlatform,
                    }),
                  },
                  0
                );
                if (res.ok) {
                  setNewSiteName('');
                  setNewSiteUrl('');
                  setFeedback({ type: 'ok', text: 'Site enregistré dans Mr Kwiti Innovation.' });
                  void loadAdminDashboards();
                } else {
                  setFeedback({ type: 'err', text: res.errorMessage || 'Impossible d’ajouter le site.' });
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
            >
              <input
                type="text"
                required
                value={newSiteName}
                onChange={(e) => setNewSiteName(e.target.value)}
                placeholder="Nom du site"
                className="min-h-[38px] px-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/20 dark:border-white/20"
              />
              <input
                type="url"
                required
                value={newSiteUrl}
                onChange={(e) => setNewSiteUrl(e.target.value)}
                placeholder="https://exemple.com"
                className="min-h-[38px] px-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/20 dark:border-white/20"
              />
              <select
                value={newSitePlatform}
                onChange={(e) => setNewSitePlatform(e.target.value)}
                className="min-h-[38px] px-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/20 dark:border-white/20"
              >
                <option value="himara_render">Himara Render</option>
                <option value="wordpress">WordPress</option>
                <option value="cloudflare">Cloudflare</option>
                <option value="web">Site Web / API</option>
              </select>
              <button
                type="submit"
                className="min-h-[38px] px-4 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
              >
                Ajouter site
              </button>
            </form>

            {siteAuditAdvice && (
              <div className="rounded-xl bg-[#113B2B] text-[#F4F3EB] border border-[#D4A537]/60 p-4 whitespace-pre-wrap">
                <strong className="text-[#D4A537] block mb-1">Diagnostic Mr Kwiti Innovation :</strong>
                {siteAuditAdvice}
              </div>
            )}

            <div className="space-y-2">
              {(webmasterData?.sites ?? []).map((site) => (
                <div
                  key={site.id}
                  className="rounded-xl himara-panel-soft-motion border border-[#17231D]/12 dark:border-white/12 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-[#D4A537]" />
                      <span>{site.name}</span>
                      <span className="font-mono text-[11px] text-[#D4A537]">({site.healthState})</span>
                    </div>
                    <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">
                      {site.url} · HTTP {site.lastStatusCode ?? '—'} · {site.lastLatencyMs ?? '—'} ms ·
                      SSL {site.sslValid ? 'OK' : 'À vérifier'} · {site.brokenLinksCount} lien(s) cassé(s)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setFeedback({ type: 'ok', text: `Audit HTTP/SSL/SEO en cours sur ${site.url}…` });
                      const res = await safeFetchJson<{
                        ok?: boolean;
                        check?: { summary: string };
                        aiAdvice?: string;
                        error?: string;
                      }>(
                        `/api/webmaster/sites/${encodeURIComponent(site.id)}/check`,
                        { method: 'POST', headers: authHeaders() },
                        0
                      );
                      if (res.ok && res.data?.check) {
                        setFeedback({ type: 'ok', text: res.data.check.summary });
                        if (res.data.aiAdvice) setSiteAuditAdvice(res.data.aiAdvice);
                        void loadAdminDashboards();
                      } else {
                        setFeedback({ type: 'err', text: res.errorMessage || 'Audit refusé.' });
                      }
                    }}
                    className="px-4 py-1.5 rounded-full bg-[#113B2B] text-[#D4A537] font-bold cursor-pointer"
                  >
                    Vérifier HTTP / SSL / SEO
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await safeFetchJson(
                  '/api/webmaster/projects',
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders() },
                    body: JSON.stringify({
                      clientName: newProjClient,
                      projectName: newProjName,
                      domainName: newProjDomain,
                      progressPct: 15,
                      status: 'en_cours',
                    }),
                  },
                  0
                );
                if (res.ok) {
                  setNewProjClient('');
                  setNewProjName('');
                  setNewProjDomain('');
                  setFeedback({ type: 'ok', text: 'Projet web ajouté au suivi Webmaster AI.' });
                  void loadAdminDashboards();
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#17231D]/10 dark:border-white/10"
            >
              <input
                type="text"
                required
                value={newProjClient}
                onChange={(e) => setNewProjClient(e.target.value)}
                placeholder="Client du projet"
                className="min-h-[38px] px-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/20 dark:border-white/20"
              />
              <input
                type="text"
                required
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
                placeholder="Nom du projet web"
                className="min-h-[38px] px-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/20 dark:border-white/20"
              />
              <input
                type="text"
                value={newProjDomain}
                onChange={(e) => setNewProjDomain(e.target.value)}
                placeholder="Domaine (ex: client.com)"
                className="min-h-[38px] px-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/20 dark:border-white/20"
              />
              <button
                type="submit"
                className="min-h-[38px] px-4 rounded-full border border-[#D4A537] text-[#113B2B] dark:text-[#D4A537] font-bold cursor-pointer"
              >
                Créer projet web
              </button>
            </form>

            {(webmasterData?.projects ?? []).map((prj) => (
              <div
                key={prj.id}
                className="rounded-xl himara-panel-soft-motion border border-[#17231D]/12 dark:border-white/12 p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold">
                    {prj.projectName} · <span className="text-[#D4A537]">{prj.clientName}</span>
                  </div>
                  <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">
                    {prj.domainName || 'Domaine à définir'} · Avancement {prj.progressPct}% · {prj.status}
                  </div>
                </div>
                {prj.pendingHumanApproval && (
                  <span className="px-3 py-1 rounded-full bg-amber-900 text-amber-100 font-bold text-[11px]">
                    Approbation humaine requise
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 4. ADMIN — MR KWITI ASSISTANCE CLIENTÈLE (CRM & ESCALADES) */}
        {activeTab === 'assistance' && isAdminAuthenticated && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Clients CRM</div>
                <div className="text-lg font-bold">{crmData?.customersCount ?? 0}</div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Tickets ouverts</div>
                <div className="text-lg font-bold">{crmData?.openTicketsCount ?? 0}</div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">Escalades humaines</div>
                <div className="text-lg font-bold text-red-500">{crmData?.escalatedCount ?? 0}</div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">CSAT moyen</div>
                <div className="text-lg font-bold text-[#D4A537]">
                  {crmData?.avgCsat != null ? `${crmData.avgCsat}/5` : '—'}
                </div>
              </div>
              <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/30 p-3">
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">1re réponse SLA</div>
                <div className="text-lg font-bold">{crmData?.avgFirstResponseMs ?? 0} ms</div>
              </div>
            </div>

            {(crmData?.tickets ?? []).slice(0, 20).map((tkt) => (
              <div
                key={tkt.id}
                className="rounded-xl himara-panel-soft-motion border border-[#17231D]/15 dark:border-white/15 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">
                    {tkt.id} · {tkt.subject}
                  </span>
                  <span className="font-mono text-[11px] text-[#D4A537]">
                    {tkt.status} · {tkt.priority}
                  </span>
                </div>
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">
                  Client : {tkt.customerName} ({tkt.customerContact || 'N/C'}) · Canal : {tkt.channel}
                  {tkt.csatScore != null ? ` · CSAT ${tkt.csatScore}/5` : ''}
                </div>
                {tkt.escalationReason && (
                  <div className="rounded-lg bg-red-950/60 border border-red-400/50 text-red-100 p-2 text-[11px]">
                    {tkt.escalationReason}
                  </div>
                )}
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {tkt.messages.map((m, idx) => (
                    <div key={idx} className="rounded-lg bg-black/5 dark:bg-white/5 p-2 whitespace-pre-wrap">
                      <strong className="uppercase text-[10px] text-[#D4A537] mr-1.5">{m.sender}:</strong>
                      {m.text}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <input
                    type="text"
                    value={adminReplyInputs[tkt.id] || ''}
                    onChange={(e) =>
                      setAdminReplyInputs((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                    }
                    placeholder="Réponse humaine Administrateur…"
                    className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#FAF9F4] dark:bg-[#0D1612] border border-[#D4A537]/30"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await safeFetchJson(
                        `/api/crm/tickets/${encodeURIComponent(tkt.id)}/reply`,
                        {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', ...authHeaders() },
                          body: JSON.stringify({
                            text: adminReplyInputs[tkt.id] || '',
                            status: 'resolu',
                          }),
                        },
                        0
                      );
                      if (res.ok) {
                        setAdminReplyInputs((prev) => ({ ...prev, [tkt.id]: '' }));
                        setFeedback({ type: 'ok', text: `Ticket ${tkt.id} résolu.` });
                        void loadAdminDashboards();
                      }
                    }}
                    className="px-4 py-1.5 rounded-full bg-[#113B2B] text-[#D4A537] font-bold cursor-pointer"
                  >
                    Répondre &amp; Résoudre
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 5. ADMIN — FOURNISSEUR IA & QUOTAS (SANS CLÉ SECRÈTE CÔTÉ CLIENT) */}
        {activeTab === 'provider' && isAdminAuthenticated && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/40 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#D4A537]" />
                  <span>Moteur IA actif : {providerData?.activeBackend.name || 'Chargement…'}</span>
                </div>
                <div className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">
                  Modèle : {providerData?.activeBackend.model || '—'} · Mode configuré :{' '}
                  <strong>{providerData?.selectedPreference || 'auto'}</strong>
                </div>
              </div>
              <div className="text-right font-mono text-[11px]">
                <div>
                  Requêtes aujourd&apos;hui : {providerData?.quotas.todayRequests ?? 0} /{' '}
                  {providerData?.quotas.dailyLimit ?? 1500}
                </div>
                <div>
                  Budget mois estimé : ${providerData?.quotas.monthCostUsd?.toFixed(4) ?? '0.0000'} / $
                  {providerData?.quotas.monthlyBudgetUsd?.toFixed(2) ?? '50.00'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(providerData?.providers ?? []).map((prov) => {
                const isSelected = providerData?.selectedPreference === prov.id;
                return (
                  <button
                    key={prov.id}
                    type="button"
                    onClick={async () => {
                      const res = await safeFetchJson<{ ok?: boolean; message?: string; error?: string }>(
                        '/api/admin/ai-provider',
                        {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', ...authHeaders() },
                          body: JSON.stringify({ provider: prov.id }),
                        },
                        0
                      );
                      if (res.ok) {
                        setFeedback({
                          type: 'ok',
                          text: res.data?.message || `Fournisseur basculé sur ${prov.id}.`,
                        });
                        void loadAdminDashboards();
                      } else {
                        setFeedback({ type: 'err', text: res.errorMessage || 'Bascule impossible.' });
                      }
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#113B2B] text-white border-[#D4A537]'
                        : 'himara-panel-soft-motion border-[#17231D]/15 dark:border-white/15 hover:border-[#D4A537]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span>{prov.label}</span>
                      <ShieldCheck
                        className={`w-4 h-4 ${prov.configured ? 'text-emerald-400' : 'text-zinc-400'}`}
                      />
                    </div>
                    <div className="text-[11px] opacity-80 mt-1">
                      {prov.configured
                        ? `Clé serveur détectée${prov.model ? ` · ${prov.model}` : ''}`
                        : 'Variable d’environnement serveur non définie'}
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7] flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#D4A537]" />
              <span>
                Sécurité : les clés API (GEMINI_API_KEY, OPENROUTER_API_KEY, OPENAI_API_KEY, GROQ_API_KEY)
                restent exclusivement dans les variables d’environnement du serveur et ne sont jamais
                saisies ou exposées dans l’application client ou APK.
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
