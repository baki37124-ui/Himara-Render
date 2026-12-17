import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  Globe,
  Headphones,
  Layers,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import type { MemberAccountSummary, OrderReceipt, PageRoute } from '../../types/himara';
import {
  CLIENT_LIMITS,
  createClientSupportTicket,
  downloadClientBackupJson,
  ensureAndLoadClientBundle,
  type RenderClientBundle,
  type RenderClientTicketRecord,
  updateClientProfile,
} from '../../services/renderClientService';
import { DASHBOARD_AMBIENT_VIDEOS } from '../../data/globalLanguagesAndCountries';
import { getBranchRegulationSpec } from '../../data/himaraLegalCharter';
import { safeFetchJson } from '../../utils/himaraHelpers';
import { downloadClientReceiptPdf } from '../../utils/himaraPdfGenerator';
import { ReceiptQrBadge } from '../ReceiptQrBadge';

type ClientSpaceTab =
  | 'sites'
  | 'domaines'
  | 'emails'
  | 'commandes'
  | 'echeances'
  | 'assistance'
  | 'profil';

interface HimaraClientSpacePanelProps {
  firebaseUser: User | null;
  firebaseAuthReady: boolean;
  memberAccount?: MemberAccountSummary | null;
  memberSessionToken?: string;
  onFirebaseGoogleSignIn?: () => Promise<User>;
  onFirebaseSignOut?: () => Promise<void>;
  onNavigate: (route: PageRoute) => void;
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  recue: 'Reçue',
  en_attente_de_paiement: 'En attente de paiement',
  payee: 'Payée',
  livree: 'Livrée',
  annulee: 'Annulée',
};

const TICKET_STATUS_LABELS: Record<string, string> = {
  ouvert: 'Ouvert',
  en_cours: 'En cours',
  resolu: 'Résolu',
};

function formatDateFr(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function HimaraClientSpacePanel({
  firebaseUser,
  firebaseAuthReady,
  memberAccount = null,
  memberSessionToken = '',
  onFirebaseGoogleSignIn,
  onFirebaseSignOut,
  onNavigate,
}: HimaraClientSpacePanelProps) {
  const [activeTab, setActiveTab] = useState<ClientSpaceTab>('sites');
  const [bundle, setBundle] = useState<RenderClientBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [panelError, setPanelError] = useState('');
  const [panelSuccess, setPanelSuccess] = useState('');

  // Formulaire Profil isolé
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [countryCity, setCountryCity] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  // Formulaire Ticket Assistance + Anti-spam
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] =
    useState<RenderClientTicketRecord['category']>('domaine');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketBusy, setTicketBusy] = useState(false);
  const [lastTicketSentAt, setLastTicketSentAt] = useState<number>(0);

  const isServerSessionActive = !firebaseUser && Boolean(memberAccount);
  const isClientConnected = Boolean(firebaseUser || memberAccount);

  const buildMemberHeaders = (): Record<string, string> => {
    const h: Record<string, string> = {};
    if (memberSessionToken && memberSessionToken !== 'cookie-session') {
      h['x-himara-member-token'] = memberSessionToken;
    }
    return h;
  };

  const applyLoadedBundle = (loaded: RenderClientBundle) => {
    setBundle(loaded);
    setDisplayName(loaded.workspace.displayName);
    setEmail(loaded.privateProfile.email);
    setPhone(loaded.privateProfile.phone);
    setCompanyName(loaded.privateProfile.companyName);
    setCountryCity(loaded.privateProfile.countryCity);
  };

  const loadClientWorkspace = async () => {
    setLoading(true);
    setPanelError('');
    try {
      if (firebaseUser) {
        const loaded = await ensureAndLoadClientBundle(firebaseUser);
        applyLoadedBundle(loaded);
      } else if (memberAccount) {
        const res = await safeFetchJson<{ ok?: boolean; bundle?: RenderClientBundle; error?: string }>(
          '/api/render/client/bundle',
          { headers: buildMemberHeaders() },
          1
        );
        if (!res.ok || !res.data?.bundle) {
          throw new Error(res.errorMessage || 'Chargement Espace Client serveur impossible.');
        }
        applyLoadedBundle(res.data.bundle);
      }
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Chargement impossible.';
      try {
        const parsed = JSON.parse(msg) as { error?: string; path?: string };
        if (parsed.error) {
          msg = `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
        }
      } catch {
        // texte brut
      }
      setPanelError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!firebaseAuthReady && !memberAccount) return;
    if (!firebaseUser && !memberAccount) {
      setBundle(null);
      return;
    }
    void loadClientWorkspace();
  }, [firebaseAuthReady, firebaseUser?.uid, memberAccount?.id, memberSessionToken]);

  const expirationsList = useMemo(() => {
    if (!bundle) return [];
    const items: { id: string; type: string; label: string; status: string; expiresAtIso: string }[] = [];
    for (const d of bundle.domains) {
      if (d.expiresAtIso) {
        items.push({
          id: `dom-${d.id}`,
          type: 'Domaine',
          label: d.domainName,
          status: d.status,
          expiresAtIso: d.expiresAtIso,
        });
      }
    }
    for (const em of bundle.emails) {
      if (em.expiresAtIso) {
        items.push({
          id: `mail-${em.id}`,
          type: 'E-mail pro',
          label: em.address,
          status: em.status,
          expiresAtIso: em.expiresAtIso,
        });
      }
    }
    for (const ord of bundle.orders) {
      if (ord.expiresAtIso) {
        items.push({
          id: `ord-${ord.id}`,
          type: `Commande (${ord.serviceType})`,
          label: ord.targetLabel,
          status: ORDER_STATUS_LABELS[ord.status] || ord.status,
          expiresAtIso: ord.expiresAtIso,
        });
      }
    }
    return items.sort((a, b) => a.expiresAtIso.localeCompare(b.expiresAtIso));
  }, [bundle]);

  const handleSignIn = async () => {
    if (!onFirebaseGoogleSignIn) return;
    setPanelError('');
    setPanelSuccess('');
    setAuthBusy(true);
    try {
      await onFirebaseGoogleSignIn();
    } catch (err) {
      setPanelError(
        err instanceof Error
          ? err.message
          : 'Connexion Google interrompue. Veuillez réessayer.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser && !memberAccount) return;
    setPanelError('');
    setPanelSuccess('');
    setProfileSaving(true);
    try {
      if (firebaseUser) {
        await updateClientProfile(firebaseUser.uid, {
          displayName,
          email,
          phone,
          companyName,
          countryCity,
        });
        await loadClientWorkspace();
        setPanelSuccess('Profil client isolé mis à jour et enregistré dans Firestore.');
      } else if (memberAccount) {
        const res = await safeFetchJson<{ ok?: boolean; bundle?: RenderClientBundle; error?: string }>(
          '/api/render/client/profile',
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              ...buildMemberHeaders(),
            },
            body: JSON.stringify({
              displayName,
              email,
              phone,
              companyName,
              countryCity,
            }),
          },
          1
        );
        if (!res.ok || !res.data?.bundle) {
          throw new Error(res.errorMessage || 'Impossible d’enregistrer le profil sur le serveur.');
        }
        applyLoadedBundle(res.data.bundle);
        setPanelSuccess('Profil client enregistré directement sur votre serveur de production.');
      }
    } catch (err) {
      setPanelError(
        err instanceof Error ? err.message : 'Impossible d’enregistrer le profil.'
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSubmitTicket = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser && !memberAccount) return;
    setPanelError('');
    setPanelSuccess('');

    const now = Date.now();
    const cooldownLeft = Math.ceil((15000 - (now - lastTicketSentAt)) / 1000);
    if (lastTicketSentAt > 0 && cooldownLeft > 0) {
      setPanelError(
        `Protection anti-spam active : patientez ${cooldownLeft} seconde(s) avant d’envoyer une nouvelle demande.`
      );
      return;
    }

    setTicketBusy(true);
    try {
      if (firebaseUser) {
        const created = await createClientSupportTicket(firebaseUser.uid, {
          subject: ticketSubject,
          category: ticketCategory,
          message: ticketMessage,
        });
        setBundle((prev) =>
          prev
            ? {
                ...prev,
                tickets: [created, ...prev.tickets],
              }
            : prev
        );
      } else if (memberAccount) {
        const res = await safeFetchJson<{ ok?: boolean; bundle?: RenderClientBundle; error?: string }>(
          '/api/render/client/tickets',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...buildMemberHeaders(),
            },
            body: JSON.stringify({
              subject: ticketSubject,
              category: ticketCategory,
              message: ticketMessage,
            }),
          },
          1
        );
        if (!res.ok || !res.data?.bundle) {
          throw new Error(res.errorMessage || 'Impossible d’envoyer votre ticket au serveur.');
        }
        applyLoadedBundle(res.data.bundle);
      }
      setLastTicketSentAt(Date.now());
      setTicketSubject('');
      setTicketMessage('');
      setPanelSuccess(
        isServerSessionActive
          ? 'Demande enregistrée sur le serveur et transmise à Mr Kwiti Assistance clientèle.'
          : 'Demande d’assistance enregistrée dans votre espace isolé.'
      );
    } catch (err) {
      setPanelError(
        err instanceof Error ? err.message : 'Impossible d’envoyer votre message.'
      );
    } finally {
      setTicketBusy(false);
    }
  };

  const tabs: { id: ClientSpaceTab; label: string; count?: number; icon: typeof Layers }[] = [
    { id: 'sites', label: 'Sites', count: bundle?.sites.length ?? 0, icon: Layers },
    { id: 'domaines', label: 'Domaines', count: bundle?.domains.length ?? 0, icon: Globe },
    { id: 'emails', label: 'E-mails', count: bundle?.emails.length ?? 0, icon: Mail },
    { id: 'commandes', label: 'Commandes', count: bundle?.orders.length ?? 0, icon: ShoppingBag },
    { id: 'echeances', label: 'Échéances', count: expirationsList.length, icon: CalendarClock },
    { id: 'assistance', label: 'Assistance', count: bundle?.tickets.length ?? 0, icon: Headphones },
    { id: 'profil', label: 'Profil & Sécurité', icon: ShieldCheck },
  ];

  return (
    <section className="rounded-2xl bg-[#0B0912] text-[#F5F3EE] border border-[#7C3AED]/45 overflow-hidden">
      {/* En-tête Espace Client Himara Render avec fond vidéo */}
      <div className="relative overflow-hidden px-6 py-6 sm:px-8 border-b border-white/10 bg-[#0B0912]">
        <video
          src={DASHBOARD_AMBIENT_VIDEOS[1].src}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(115deg, rgba(11, 9, 18, 0.90) 0%, rgba(19, 13, 34, 0.78) 60%, rgba(12, 32, 24, 0.88) 100%)',
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#D4A537]">
              <Lock className="w-3.5 h-3.5" />
              <span>
                {isServerSessionActive
                  ? 'Himara Render · Espace Client Autonome (Serveur & PostgreSQL 24/7)'
                  : 'Himara Render · Espace Client Isolé (Serveur & Cloud)'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {bundle ? `Bonjour, ${bundle.workspace.displayName}` : 'Connexion & Espace Client'}
            </h2>
            <p className="text-xs sm:text-sm text-[#CFC9E0]">
              {bundle
                ? `Compte ${bundle.workspace.accountStatus === 'actif' ? 'Actif' : 'Suspendu'} · Identifiant isolé ${bundle.workspace.uid.slice(0, 10)}…`
                : 'Connectez-vous pour accéder à vos sites, domaines, e-mails pro, commandes, échéances et assistance.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isClientConnected && bundle && (
              <>
                <button
                  type="button"
                  onClick={() => downloadClientBackupJson(bundle)}
                  className="min-h-[40px] px-3.5 rounded-lg bg-black/35 border border-white/20 hover:border-[#D4A537] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#D4A537]" />
                  <span>Sauvegarde JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadClientWorkspace()}
                  disabled={loading}
                  className="min-h-[40px] px-3.5 rounded-lg bg-black/35 border border-white/20 hover:border-[#7C3AED] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Actualiser</span>
                </button>
              </>
            )}
            {firebaseUser && onFirebaseSignOut && (
              <button
                type="button"
                onClick={async () => {
                  await onFirebaseSignOut();
                  setBundle(null);
                  setPanelSuccess('Vous avez été déconnecté de Firebase Auth.');
                }}
                className="min-h-[40px] px-4 rounded-lg bg-[#1A132B] hover:bg-red-950/60 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Déconnexion</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Messages d'erreur ou de confirmation */}
      {(panelError || panelSuccess) && (
        <div className="px-6 sm:px-8 pt-4">
          {panelError && (
            <div className="rounded-xl bg-[#241118] border border-red-400/50 px-4 py-3 text-xs sm:text-sm text-red-100">
              {panelError}
            </div>
          )}
          {panelSuccess && (
            <div className="rounded-xl bg-[#161028] border border-[#D4A537]/55 px-4 py-3 text-xs sm:text-sm text-[#F5F3EE] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D4A537] shrink-0" />
              <span>{panelSuccess}</span>
            </div>
          )}
        </div>
      )}

      {/* État non connecté */}
      {!firebaseAuthReady && !memberAccount ? (
        <div className="p-8 text-sm text-[#CFC9E0]">
          Vérification de votre session en cours…
        </div>
      ) : !isClientConnected ? (
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
              Ouvrez votre Espace Client sécurisé
            </h3>
            <p className="text-sm text-[#CFC9E0] leading-relaxed">
              Votre espace client fonctionne avec votre{' '}
              <strong className="text-white">Compte Membre Serveur</strong> (100 % autonome hors
              Google AI Studio et sur Android APK) ou via Google. Gérez vos{' '}
              <strong className="text-white">
                sites, domaines, e-mails pro, commandes, échéances et demandes d&apos;assistance
              </strong>
              .
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-[#DFD9EE]">
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#D4A537] shrink-0" />
                <span>Accès isolé par compte vérifié (Serveur PostgreSQL &amp; Cloud)</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#D4A537] shrink-0" />
                <span>Sauvegarde téléchargeable à tout moment au format JSON</span>
              </li>
            </ul>
          </div>
          <div className="lg:col-span-5 rounded-xl bg-[#130F20] border border-[#7C3AED]/40 p-5 space-y-3">
            {onFirebaseGoogleSignIn && (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={authBusy}
                className="w-full min-h-[46px] px-5 rounded-xl bg-[#D4A537] hover:bg-[#E2B74B] text-[#09080E] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <UserCheck className="w-4 h-4" />
                <span>{authBusy ? 'Connexion en cours…' : 'Se connecter avec Google'}</span>
              </button>
            )}
            <a
              href="#himara-member-auth-box"
              className="w-full min-h-[44px] px-5 rounded-xl border border-[#D4A537]/50 hover:bg-[#1B1430] text-[#F5F3EE] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Lock className="w-4 h-4 text-[#D4A537]" />
              <span>Connexion Compte Membre (Serveur &amp; APK)</span>
            </a>
            <p className="text-[11px] text-[#A79EC0] leading-relaxed">
              Le Compte Membre fonctionne 24/7 sur le serveur indépendant Render/PostgreSQL et dans
              l&apos;application Android APK sans dépendre de Google AI Studio.
            </p>
          </div>
        </div>
      ) : (
        /* Espace Client Connecté (Sidebar + Contenu) */
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Navigation latérale / mobile */}
          <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-white/10 p-4 space-y-1.5 bg-[#08060D]">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPanelError('');
                    setPanelSuccess('');
                  }}
                  className={`w-full min-h-[42px] px-3.5 rounded-xl flex items-center justify-between gap-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1B1330] text-[#D4A537] border border-[#D4A537]/50'
                      : 'text-[#D6D0E4] hover:bg-[#120E1D] border border-transparent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  {typeof tab.count === 'number' && (
                    <span className="font-mono text-xs tabular-nums text-[#A79EC0]">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Panneau principal */}
          <div className="lg:col-span-9 p-5 sm:p-7 space-y-6">
            {loading && !bundle ? (
              <div className="text-sm text-[#CFC9E0]">Chargement de vos données isolées…</div>
            ) : (
              <>
                {/* 1. SITES */}
                {activeTab === 'sites' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-white">Mes sites web</h3>
                        <p className="text-xs text-[#A79EC0]">
                          Sites publiés ou en brouillon rattachés à votre compte
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('render-sites')}
                        className="min-h-[38px] px-4 rounded-lg bg-[#6D28D9] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                      >
                        Voir les 7 modèles
                      </button>
                    </div>

                    {!bundle || bundle.sites.length === 0 ? (
                      <div className="rounded-xl bg-[#120E1D] border border-white/10 p-6 space-y-3">
                        <p className="text-sm font-semibold text-white">
                          Aucun site créé pour le moment
                        </p>
                        <p className="text-xs text-[#CFC9E0] leading-relaxed">
                          Votre espace est prêt et isolé sous Firebase. Préparez votre modèle sur la
                          page <span className="font-semibold text-[#D4A537]">Sites</span> et
                          suivez sa mise en ligne sur <span className="font-mono">/sites/nom</span>.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {bundle.sites.map((site) => (
                          <div
                            key={site.id}
                            className="rounded-xl bg-[#120E1D] border border-white/10 p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-white">{site.name}</span>
                              <span className="text-xs text-[#D4A537] capitalize">
                                {site.status.replace('_', ' ')}
                              </span>
                            </div>
                            <div className="font-mono text-xs text-[#C4B5FD]">
                              /sites/{site.slug}
                            </div>
                            <div className="text-xs text-[#9D95B5]">
                              Modèle : {site.templateId} · Mis à jour : {formatDateFr(site.updatedAtIso)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. DOMAINES */}
                {activeTab === 'domaines' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-white">Mes domaines</h3>
                        <p className="text-xs text-[#A79EC0]">
                          Noms de domaine enregistrés ou en cours de validation
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('render-domains')}
                        className="min-h-[38px] px-4 rounded-lg bg-[#6D28D9] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                      >
                        Vérifier un format de domaine
                      </button>
                    </div>

                    {!bundle || bundle.domains.length === 0 ? (
                      <div className="rounded-xl bg-[#120E1D] border border-white/10 p-6 space-y-3">
                        <p className="text-sm font-semibold text-white">
                          Aucun domaine enregistré dans votre espace
                        </p>
                        <p className="text-xs text-[#CFC9E0]">
                          Soumettez votre nom de domaine depuis la page{' '}
                          <span className="font-semibold text-[#D4A537]">Domaines</span> : en Phase 1
                          manuelle, l&apos;Administrateur contrôle la disponibilité réelle et assure
                          l&apos;enregistrement.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-white/10">
                        <table className="w-full text-left text-xs sm:text-sm">
                          <thead className="bg-[#140F22] text-[#D4A537]">
                            <tr>
                              <th className="px-4 py-3">Domaine</th>
                              <th className="px-4 py-3">Statut</th>
                              <th className="px-4 py-3 text-right">Échéance</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/10">
                            {bundle.domains.map((dom) => (
                              <tr key={dom.id}>
                                <td className="px-4 py-3 font-mono text-white">{dom.domainName}</td>
                                <td className="px-4 py-3 capitalize text-[#CFC9E0]">
                                  {dom.status.replace('_', ' ')}
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#CFC9E0]">
                                  {formatDateFr(dom.expiresAtIso)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. E-MAILS */}
                {activeTab === 'emails' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-white">
                          Mes e-mails professionnels
                        </h3>
                        <p className="text-xs text-[#A79EC0]">
                          Boîtes personnalisées rattachées à vos domaines
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('render-email')}
                        className="min-h-[38px] px-4 rounded-lg border border-white/20 hover:border-[#D4A537] text-white text-xs font-medium cursor-pointer"
                      >
                        Détails du service E-mail
                      </button>
                    </div>

                    {!bundle || bundle.emails.length === 0 ? (
                      <div className="rounded-xl bg-[#120E1D] border border-white/10 p-6 space-y-2">
                        <p className="text-sm font-semibold text-white">
                          Aucune boîte e-mail professionnelle active
                        </p>
                        <p className="text-xs text-[#CFC9E0]">
                          Vos adresses (contact@, direction@…) livrées par l&apos;administrateur
                          seront listées ici avec leur date d&apos;échéance.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {bundle.emails.map((em) => (
                          <div
                            key={em.id}
                            className="rounded-xl bg-[#120E1D] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-mono text-sm text-white">{em.address}</div>
                              <div className="text-xs text-[#9D95B5]">Domaine : {em.domainName}</div>
                            </div>
                            <div className="text-right text-xs">
                              <div className="text-[#D4A537] capitalize">
                                {em.status.replace('_', ' ')}
                              </div>
                              <div className="font-mono tabular-nums text-[#A79EC0]">
                                Échéance : {formatDateFr(em.expiresAtIso)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 4. COMMANDES */}
                {activeTab === 'commandes' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-white">Mes commandes</h3>
                        <p className="text-xs text-[#A79EC0]">
                          Statuts Phase 1 gérés par l&apos;administrateur : reçue · en attente de
                          paiement · payée · livrée · annulée
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate('render-pricing')}
                          className="min-h-[38px] px-4 rounded-lg border border-white/20 hover:border-[#D4A537] text-white text-xs font-medium cursor-pointer"
                        >
                          Politique tarifaire
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('legal')}
                          className="min-h-[38px] px-4 rounded-lg bg-[#113B2B] border border-[#D4A537]/50 text-[#D4A537] text-xs font-semibold cursor-pointer"
                        >
                          Règlement Himara Render
                        </button>
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#140F22] border border-[#D4A537]/30 px-3.5 py-2.5 text-[11px] text-[#CFC9E0]">
                      <strong className="text-[#D4A537]">{getBranchRegulationSpec('render').receiptHeader} :</strong>{' '}
                      {getBranchRegulationSpec('render').receiptGuarantee}
                    </div>

                    {!bundle || bundle.orders.length === 0 ? (
                      <div className="rounded-xl bg-[#120E1D] border border-white/10 p-6 space-y-2">
                        <p className="text-sm font-semibold text-white">
                          Aucune demande de commande enregistrée
                        </p>
                        <p className="text-xs text-[#CFC9E0]">
                          Vos demandes de domaine, e-mail pro, site ou hébergement apparaissent ici
                          avec leur statut en direct géré par l&apos;Administrateur.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {bundle.orders.map((ord) => {
                          const mappedOrderStatus: OrderReceipt['status'] =
                            ord.status === 'payee' || ord.status === 'livree'
                              ? 'Payée & Confirmée'
                              : ord.status === 'annulee'
                                ? 'Refusée'
                                : 'En attente de transfert';
                          const renderReceipt: OrderReceipt = {
                            id: ord.id,
                            date: formatDateFr(ord.createdAtIso),
                            buyerName:
                              bundle.workspace.displayName ||
                              firebaseUser?.email ||
                              memberAccount?.email ||
                              'Client Himara Render',
                            buyerEmail: firebaseUser?.email || memberAccount?.email || undefined,
                            buyerContact:
                              bundle.privateProfile.phone ||
                              firebaseUser?.email ||
                              memberAccount?.phone ||
                              memberAccount?.email ||
                              undefined,
                            paymentMethod: 'Himara Render · Validation Administrateur',
                            beneficiary: 'HIMARA GROUP · Himara Render',
                            totalUsd: 0,
                            status: mappedOrderStatus,
                            items: [
                              {
                                itemId: ord.id,
                                title: `${ord.targetLabel} (${ord.serviceType})`,
                                branch: 'render',
                                quantity: 1,
                                priceUsd: 0,
                                downloadLabel: 'Accès Himara Render',
                              },
                            ],
                          };
                          return (
                            <div
                              key={ord.id}
                              className="rounded-xl bg-[#120E1D] border border-white/10 p-4 space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="space-y-1">
                                  <div className="text-sm font-semibold text-white">
                                    {ord.targetLabel}
                                  </div>
                                  <div className="text-xs text-[#9D95B5]">
                                    Service : {ord.serviceType} · Créée le {formatDateFr(ord.createdAtIso)}
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className="text-xs font-semibold text-[#D4A537]">
                                    {ORDER_STATUS_LABELS[ord.status] || ord.status}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void downloadClientReceiptPdf(renderReceipt, 'USD ($)')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#09080E] text-xs font-bold cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Reçu PDF + QR</span>
                                  </button>
                                </div>
                              </div>
                              <ReceiptQrBadge receipt={renderReceipt} compact darkSurface />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* 5. ÉCHÉANCES */}
                {activeTab === 'echeances' && (
                  <div className="space-y-4">
                    <div className="border-b border-white/10 pb-3">
                      <h3 className="font-display text-xl font-bold text-white">
                        Échéances de vos services
                      </h3>
                      <p className="text-xs text-[#A79EC0]">
                        Calendrier chronologique réel de renouvellement de vos domaines, e-mails et
                        hébergements
                      </p>
                    </div>

                    {expirationsList.length === 0 ? (
                      <div className="rounded-xl bg-[#120E1D] border border-white/10 p-6 space-y-2">
                        <p className="text-sm font-semibold text-white">
                          Aucune échéance à afficher pour le moment
                        </p>
                        <p className="text-xs text-[#CFC9E0]">
                          Aucune date factice n&apos;est générée. Dès qu&apos;un domaine, une boîte
                          e-mail ou un hébergement actif vous est livré, son échéance réelle apparaît
                          ici.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#120E1D]">
                        {expirationsList.map((exp) => (
                          <div
                            key={exp.id}
                            className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
                          >
                            <div>
                              <span className="font-semibold text-white">{exp.label}</span>
                              <span className="ml-2 text-xs text-[#9D95B5]">· {exp.type}</span>
                            </div>
                            <span className="font-mono tabular-nums text-[#D4A537]">
                              {formatDateFr(exp.expiresAtIso)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 6. ASSISTANCE */}
                {activeTab === 'assistance' && (
                  <div className="space-y-6">
                    <div className="border-b border-white/10 pb-3">
                      <h3 className="font-display text-xl font-bold text-white">
                        Assistance client isolée
                      </h3>
                      <p className="text-xs text-[#A79EC0]">
                        Envoyez une demande directement stockée dans votre espace privé Firestore
                      </p>
                    </div>

                    <form
                      onSubmit={handleSubmitTicket}
                      className="rounded-xl bg-[#120E1D] border border-[#7C3AED]/40 p-5 space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label htmlFor="ticket-subject" className="text-xs text-[#CFC9E0] block">
                            Sujet ({CLIENT_LIMITS.TICKET_SUBJECT_MIN}–{CLIENT_LIMITS.TICKET_SUBJECT_MAX} caractères)
                          </label>
                          <input
                            id="ticket-subject"
                            type="text"
                            required
                            minLength={CLIENT_LIMITS.TICKET_SUBJECT_MIN}
                            maxLength={CLIENT_LIMITS.TICKET_SUBJECT_MAX}
                            value={ticketSubject}
                            onChange={(e) => setTicketSubject(e.target.value)}
                            placeholder="Ex : Question sur mon nom de domaine"
                            className="w-full min-h-[42px] px-3 rounded-lg bg-[#07060B] text-white border border-white/15 focus:outline-none focus:ring-2 focus:ring-[#D4A537] text-xs sm:text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label htmlFor="ticket-category" className="text-xs text-[#CFC9E0] block">
                            Catégorie
                          </label>
                          <select
                            id="ticket-category"
                            value={ticketCategory}
                            onChange={(e) =>
                              setTicketCategory(
                                e.target.value as RenderClientTicketRecord['category']
                              )
                            }
                            className="w-full min-h-[42px] px-3 rounded-lg bg-[#07060B] text-white border border-white/15 text-xs sm:text-sm"
                          >
                            <option value="domaine">Domaine</option>
                            <option value="email">E-mail professionnel</option>
                            <option value="site">Créateur de sites</option>
                            <option value="hebergement">Hébergement &amp; SSL</option>
                            <option value="facturation">Commandes &amp; tarifs</option>
                            <option value="autre">Autre demande</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="ticket-message" className="text-xs text-[#CFC9E0] block">
                          Message ({CLIENT_LIMITS.TICKET_MESSAGE_MIN}–{CLIENT_LIMITS.TICKET_MESSAGE_MAX} caractères)
                        </label>
                        <textarea
                          id="ticket-message"
                          required
                          rows={4}
                          minLength={CLIENT_LIMITS.TICKET_MESSAGE_MIN}
                          maxLength={CLIENT_LIMITS.TICKET_MESSAGE_MAX}
                          value={ticketMessage}
                          onChange={(e) => setTicketMessage(e.target.value)}
                          placeholder="Décrivez votre besoin avec précision…"
                          className="w-full p-3 rounded-lg bg-[#07060B] text-white border border-white/15 focus:outline-none focus:ring-2 focus:ring-[#D4A537] text-xs sm:text-sm"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={ticketBusy}
                        className="min-h-[42px] px-5 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#09080E] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <Send className="w-4 h-4" />
                        <span>{ticketBusy ? 'Envoi sécurisé…' : 'Envoyer le ticket'}</span>
                      </button>
                    </form>

                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold text-white">
                        Vos demandes récentes ({bundle?.tickets.length ?? 0})
                      </h4>
                      {!bundle || bundle.tickets.length === 0 ? (
                        <p className="text-xs text-[#9D95B5]">
                          Aucune demande d&apos;assistance soumise pour le moment.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {bundle.tickets.map((tkt) => (
                            <div
                              key={tkt.id}
                              className="rounded-xl bg-[#120E1D] border border-white/10 p-4 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-sm text-white">
                                  {tkt.subject}
                                </span>
                                <span className="text-xs font-medium text-[#D4A537]">
                                  {TICKET_STATUS_LABELS[tkt.status] || tkt.status}
                                </span>
                              </div>
                              <p className="text-xs text-[#CFC9E0] leading-relaxed">
                                {tkt.message}
                              </p>
                              <div className="text-[11px] text-[#9D95B5]">
                                Catégorie : {tkt.category} · Envoyé le {formatDateFr(tkt.createdAtIso)}
                              </div>
                              {tkt.adminReply && (
                                <div className="mt-2 pt-2 border-t border-white/10 text-xs text-[#E7E3F3]">
                                  <strong className="text-[#D4A537]">Réponse équipe :</strong>{' '}
                                  {tkt.adminReply}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 7. PROFIL ISOLÉ */}
                {activeTab === 'profil' && (
                  <form onSubmit={handleSaveProfile} className="space-y-5">
                    <div className="border-b border-white/10 pb-3">
                      <h3 className="font-display text-xl font-bold text-white">
                        Profil &amp; Coordonnées privées
                      </h3>
                      <p className="text-xs text-[#A79EC0]">
                        Vos coordonnées privées sont stockées dans une sous-collection isolée
                        accessible uniquement par vous et l&apos;administrateur.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="prof-name" className="text-xs text-[#CFC9E0] block">
                          Nom affiché *
                        </label>
                        <input
                          id="prof-name"
                          type="text"
                          required
                          maxLength={CLIENT_LIMITS.DISPLAY_NAME_MAX}
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#07060B] text-white border border-white/15 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="prof-email" className="text-xs text-[#CFC9E0] block">
                          Adresse e-mail de contact
                        </label>
                        <input
                          id="prof-email"
                          type="email"
                          maxLength={CLIENT_LIMITS.EMAIL_MAX}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#07060B] text-white border border-white/15 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="prof-phone" className="text-xs text-[#CFC9E0] block">
                          Téléphone / WhatsApp
                        </label>
                        <input
                          id="prof-phone"
                          type="tel"
                          maxLength={CLIENT_LIMITS.PHONE_MAX}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+243 …"
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#07060B] text-white border border-white/15 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="prof-company" className="text-xs text-[#CFC9E0] block">
                          Organisation / Entreprise / Église
                        </label>
                        <input
                          id="prof-company"
                          type="text"
                          maxLength={CLIENT_LIMITS.COMPANY_MAX}
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#07060B] text-white border border-white/15 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label htmlFor="prof-city" className="text-xs text-[#CFC9E0] block">
                          Ville et pays
                        </label>
                        <input
                          id="prof-city"
                          type="text"
                          maxLength={CLIENT_LIMITS.COUNTRY_CITY_MAX}
                          value={countryCity}
                          onChange={(e) => setCountryCity(e.target.value)}
                          placeholder="Ex : Kinshasa, RD Congo"
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#07060B] text-white border border-white/15 text-xs sm:text-sm"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="min-h-[44px] px-6 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#09080E] text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {profileSaving ? 'Enregistrement…' : 'Enregistrer mon profil'}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
