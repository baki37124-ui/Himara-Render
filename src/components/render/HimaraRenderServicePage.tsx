import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Layers,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import sitesStudioImg from '../../assets/images/himara_render_sites_studio_1797162874259.jpg';
import securityVaultImg from '../../assets/images/himara_render_security_vault_1797162873476.jpg';
import { DASHBOARD_AMBIENT_VIDEOS } from '../../data/globalLanguagesAndCountries';
import {
  evaluateDomainInput,
  RENDER_HONEST_PRICING_ITEMS,
  RENDER_SERVICES,
  RENDER_SITE_TEMPLATES,
  RENDER_SUPPORTED_EXTENSIONS,
  type DomainSyntaxEvaluation,
} from '../../data/himaraRenderData';
import type { PageRoute } from '../../types/himara';
import {
  copyTextSafely,
  getLiveBoutiqueUrl,
  readImageAsDataUrl,
  safeFetchJson,
  sanitizeExternalUrl,
} from '../../utils/himaraHelpers';
import { ResilientImage } from '../ResilientImage';
import { SkeletonLoader } from '../SkeletonLoader';

export interface PublicSiteRecord {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  templateId: string;
  category: string;
  ownerName: string;
  ownerEmail?: string;
  primaryColor: string;
  accentColor: string;
  heroImageUrl?: string;
  aboutText: string;
  servicesList: string[];
  ctaLabel: string;
  ctaUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  whatsapp?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export type RenderServicePageRoute = Extract<
  PageRoute,
  | 'render-domains'
  | 'render-email'
  | 'render-sites'
  | 'render-hosting'
  | 'render-security'
  | 'render-pricing'
>;

interface HimaraRenderServicePageProps {
  route: RenderServicePageRoute;
  initialDomainQuery?: string;
  allowOpenSiteBuilder?: boolean;
  onDomainSearchSubmit?: (domainQuery: string) => void;
  onOpenSiteSlug?: (slug: string) => void;
  onNavigate: (route: PageRoute) => void;
}

export function HimaraRenderServicePage({
  route,
  initialDomainQuery = '',
  allowOpenSiteBuilder = true,
  onDomainSearchSubmit,
  onOpenSiteSlug,
  onNavigate,
}: HimaraRenderServicePageProps) {
  const [domainInput, setDomainInput] = useState(initialDomainQuery);
  const [selectedExt, setSelectedExt] = useState('.com');
  const [evaluation, setEvaluation] = useState<DomainSyntaxEvaluation | null>(() =>
    initialDomainQuery ? evaluateDomainInput(initialDomainQuery, '.com') : null
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState(RENDER_SITE_TEMPLATES[0].id);
  const [copiedServiceLink, setCopiedServiceLink] = useState(false);

  // Créateur libre de sites (/api/sites — sans barrière ni blocage)
  const [siteTitle, setSiteTitle] = useState('');
  const [siteSlugInput, setSiteSlugInput] = useState('');
  const [siteTagline, setSiteTagline] = useState('');
  const [siteCategory, setSiteCategory] = useState('Entreprise & Services');
  const [siteOwnerName, setSiteOwnerName] = useState('');
  const [siteOwnerEmail, setSiteOwnerEmail] = useState('');
  const [sitePrimaryColor, setSitePrimaryColor] = useState('#113B2B');
  const [siteAccentColor, setSiteAccentColor] = useState('#D4A537');
  const [siteAboutText, setSiteAboutText] = useState('');
  const [siteServicesText, setSiteServicesText] = useState('');
  const [siteHeroImageUrl, setSiteHeroImageUrl] = useState('');
  const [siteCtaLabel, setSiteCtaLabel] = useState('Nous contacter');
  const [siteCtaUrl, setSiteCtaUrl] = useState('');
  const [siteContactEmail, setSiteContactEmail] = useState('');
  const [siteContactPhone, setSiteContactPhone] = useState('');
  const [siteWhatsapp, setSiteWhatsapp] = useState('');
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [siteBusy, setSiteBusy] = useState(false);
  const [siteError, setSiteError] = useState('');
  const [createdSite, setCreatedSite] = useState<PublicSiteRecord | null>(null);
  const [copiedSiteUrlSlug, setCopiedSiteUrlSlug] = useState<string | null>(null);
  const [publishedSites, setPublishedSites] = useState<PublicSiteRecord[]>([]);
  const [sitesLoading, setSitesLoading] = useState(false);

  const activeTemplate =
    RENDER_SITE_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? RENDER_SITE_TEMPLATES[0];

  const loadPublishedSites = async () => {
    setSitesLoading(true);
    try {
      const res = await safeFetchJson<{ sites?: PublicSiteRecord[] }>('/api/sites', undefined, 1);
      if (res.ok && Array.isArray(res.data?.sites)) {
        setPublishedSites(res.data.sites);
      }
    } finally {
      setSitesLoading(false);
    }
  };

  useEffect(() => {
    if (route === 'render-sites') {
      void loadPublishedSites();
    }
  }, [route]);

  const computedPreviewSlug = (siteSlugInput.trim() || siteTitle.trim() || 'mon-site-himara')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const handlePublishFreeSite = async (e: FormEvent) => {
    e.preventDefault();
    setSiteError('');
    if (!allowOpenSiteBuilder) {
      setSiteError('La création libre de sites est temporairement désactivée par l’Administrateur.');
      return;
    }
    if (siteTitle.trim().length < 2) {
      setSiteError('Veuillez indiquer le nom ou titre de votre site (au moins 2 caractères).');
      return;
    }
    setSiteBusy(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean; site?: PublicSiteRecord; error?: string }>(
        '/api/sites',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: siteTitle.trim(),
            slug: siteSlugInput.trim() || undefined,
            tagline: siteTagline.trim(),
            templateId: selectedTemplateId,
            category: siteCategory.trim() || 'Site Web',
            ownerName: siteOwnerName.trim() || 'Créateur Himara Render',
            ownerEmail: siteOwnerEmail.trim() || undefined,
            primaryColor: sitePrimaryColor,
            accentColor: siteAccentColor,
            heroImageUrl: siteHeroImageUrl.trim(),
            aboutText: siteAboutText.trim(),
            servicesList: siteServicesText
              .split(/\n|;/)
              .map((s) => s.trim())
              .filter(Boolean),
            ctaLabel: siteCtaLabel.trim() || 'Nous contacter',
            ctaUrl: siteCtaUrl.trim(),
            contactEmail: siteContactEmail.trim() || siteOwnerEmail.trim(),
            contactPhone: siteContactPhone.trim(),
            whatsapp: siteWhatsapp.trim(),
          }),
        },
        1
      );
      if (!res.ok || !res.data?.site) {
        setSiteError(res.errorMessage || res.data?.error || 'Impossible de publier ce site.');
        return;
      }
      setCreatedSite(res.data.site);
      setPublishedSites((prev) => [res.data!.site!, ...prev.filter((s) => s.id !== res.data!.site!.id)]);
    } finally {
      setSiteBusy(false);
    }
  };

  const handleDomainSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = evaluateDomainInput(domainInput, selectedExt);
    setEvaluation(res);
    if (res.valid && onDomainSearchSubmit) {
      onDomainSearchSubmit(res.normalized);
    }
  };

  const serviceNavTabs: { route: RenderServicePageRoute; label: string }[] = [
    { route: 'render-domains', label: 'Domaines' },
    { route: 'render-email', label: 'E-mail' },
    { route: 'render-sites', label: 'Sites' },
    { route: 'render-hosting', label: 'Hébergement' },
    { route: 'render-security', label: 'Sécurité' },
    { route: 'render-pricing', label: 'Tarifs' },
  ];

  const pageMeta: Record<
    RenderServicePageRoute,
    { kicker: string; title: string; subtitle: string; icon: typeof Globe }
  > = {
    'render-domains': {
      kicker: 'Service 01 · Domaines',
      title: 'Noms de domaine et gestion DNS',
      subtitle:
        'Choisissez une adresse fiable pour votre site et vos e-mails professionnels, avec vérification manuelle honnête en Phase 1 et connexion API ResellerClub en Phase 2.',
      icon: Globe,
    },
    'render-email': {
      kicker: 'Service 02 · E-mail professionnel',
      title: 'Messagerie sur votre propre nom de domaine',
      subtitle:
        'Créez des adresses contact@, direction@ ou equipe@ associées à votre domaine officiel, configurées pour limiter les rejets anti-spam.',
      icon: Mail,
    },
    'render-sites': {
      kicker: 'Service 03 · Créateur de sites',
      title: '7 modèles professionnels publiés sur /sites/nom',
      subtitle:
        'Conception guidée, adaptation automatique ordinateur et téléphone, validation par l’administrateur et visibilité dans Mweputite VVIP Promax.',
      icon: Layers,
    },
    'render-hosting': {
      kicker: 'Service 04 · Hébergement',
      title: 'Hébergement multi-sites sur plateforme unifiée',
      subtitle:
        'Une seule application robuste capable d’héberger des milliers de sites clients tout en isolant chaque espace et ses fichiers.',
      icon: Server,
    },
    'render-security': {
      kicker: 'Service 05 · Sécurité & SSL',
      title: 'Certificats SSL/TLS, isolation client et protection anti-abus',
      subtitle:
        'Chiffrement HTTPS permanent, séparation stricte par utilisateur, limitation de requêtes par IP et sauvegardes régulières.',
      icon: ShieldCheck,
    },
    'render-pricing': {
      kicker: 'Service 06 · Tarifs & commandes',
      title: 'Transparence tarifaire et fonctionnement Phase 1',
      subtitle:
        'Aucun tarif fictif ni estimation inventée. Les montants officiels sont définis par l’administrateur et validés avant paiement.',
      icon: Tag,
    },
  };

  const currentMeta = pageMeta[route];
  const HeaderIcon = currentMeta.icon;
  const routeHashMap: Record<RenderServicePageRoute, string> = {
    'render-domains': '#domaines',
    'render-email': '#email-pro',
    'render-sites': '#sites-web',
    'render-hosting': '#hebergement',
    'render-security': '#securite',
    'render-pricing': '#tarifs',
  };
  const serviceHash = routeHashMap[route];
  const serviceUrl = getLiveBoutiqueUrl(serviceHash);

  return (
    <div className="bg-[#07060B] text-[#F5F3EE] min-h-[75vh]">
      {/* En-tête de service avec fond vidéo animé */}
      <section className="relative overflow-hidden border-b border-[#7C3AED]/30 bg-[#0A0812]">
        <video
          src={DASHBOARD_AMBIENT_VIDEOS[0].src}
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
              'linear-gradient(125deg, rgba(7, 6, 15, 0.90) 0%, rgba(19, 13, 34, 0.78) 60%, rgba(11, 28, 22, 0.88) 100%)',
          }}
        />
        <div className="relative z-10 max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigate('render-home')}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#D4A537] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Retour à l&apos;accueil Himara Render</span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              {serviceNavTabs.map((tab) => {
                const active = tab.route === route;
                return (
                  <button
                    key={tab.route}
                    type="button"
                    onClick={() => onNavigate(tab.route)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#D4A537] text-[#09080E] font-semibold'
                        : 'bg-[#120E1D]/90 text-[#D6D0E4] border border-white/10 hover:border-[#7C3AED]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onNavigate('render-apps')}
                className="min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer bg-[#113B2B] text-[#F0C75A] border border-[#D4A537]/50 hover:bg-[#19543D]"
              >
                Himara App&apos;s
              </button>
            </div>
          </div>

          <div className="max-w-3xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#D4A537]">
              <HeaderIcon className="w-4 h-4" />
              <span>{currentMeta.kicker}</span>
            </div>
            <h1
              className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {currentMeta.title}
            </h1>
            <p className="text-sm sm:text-base text-[#D6D0E4] leading-relaxed">
              {currentMeta.subtitle}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2.5 text-xs">
              <a
                href={`/${serviceHash}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/50 border border-[#D4A537]/40 text-[#F0C75A] font-mono hover:border-[#D4A537] break-all"
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" />
                <span>{serviceUrl}</span>
              </a>
              <button
                type="button"
                onClick={async () => {
                  await copyTextSafely(serviceUrl);
                  setCopiedServiceLink(true);
                  window.setTimeout(() => setCopiedServiceLink(false), 2500);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4A537] text-[#09080E] font-bold cursor-pointer"
              >
                {copiedServiceLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedServiceLink ? 'Lien copié' : 'Copier le lien du service'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Contenu détaillé spécifique à chaque service */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {route === 'render-domains' && (
          <div className="space-y-10">
            {/* Outil de validation de domaine */}
            <div className="rounded-2xl bg-[#100D18] border border-[#7C3AED]/45 p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-white">
                Contrôler le format d&apos;un nom de domaine
              </h2>
              <form onSubmit={handleDomainSubmit} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#D4A537] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    placeholder="Ex : maison-lumiere.com"
                    aria-label="Nom de domaine à vérifier"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#07060B] text-white placeholder:text-[#8E86A8] border border-[#7C3AED]/50 focus:outline-none focus:ring-2 focus:ring-[#D4A537] text-sm"
                  />
                </div>
                <select
                  value={selectedExt}
                  onChange={(e) => setSelectedExt(e.target.value)}
                  aria-label="Extension par défaut"
                  className="min-h-[46px] px-4 rounded-xl bg-[#07060B] text-white border border-white/15 font-mono text-sm cursor-pointer"
                >
                  {RENDER_SUPPORTED_EXTENSIONS.map((ext) => (
                    <option key={ext.tld} value={ext.tld}>
                      {ext.tld}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="min-h-[46px] px-6 rounded-xl bg-[#D4A537] hover:bg-[#E2B74B] text-[#09080E] text-sm font-semibold whitespace-nowrap cursor-pointer"
                >
                  Valider le format
                </button>
              </form>

              {evaluation && (
                <div
                  className={`rounded-xl border p-4 text-xs sm:text-sm space-y-1.5 ${
                    evaluation.valid
                      ? 'bg-[#161126] border-[#D4A537]/50 text-[#F5F3EE]'
                      : 'bg-[#211017] border-red-400/50 text-red-100'
                  }`}
                >
                  {!evaluation.valid ? (
                    <p>{evaluation.errorMessage}</p>
                  ) : (
                    <>
                      <div className="font-mono font-bold text-[#D4A537]">
                        {evaluation.normalized}
                      </div>
                      <p className="text-[#CFC9E0]">
                        Syntaxe conforme. La vérification réelle de disponibilité est réservée à
                        l&apos;administrateur en Phase 1 puis à l&apos;API ResellerClub côté
                        serveur en Phase 2.
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Tableau honnête des extensions prises en charge */}
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-white">
                Extensions prises en charge
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {RENDER_SUPPORTED_EXTENSIONS.map((ext) => (
                  <div
                    key={ext.tld}
                    className="rounded-xl bg-[#100D18] border border-white/10 p-5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-lg font-bold text-[#D4A537]">{ext.tld}</span>
                      <span className="text-xs text-[#A79EC0]">{ext.category}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#CFC9E0] leading-relaxed">
                      {ext.usage}
                    </p>
                    <p className="text-xs text-[#9D95B5]">
                      Tarif : validé par l&apos;administrateur selon le barème officiel Phase 1.
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {route === 'render-email' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="rounded-2xl bg-[#100D18] border border-white/10 p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">
                  Ce qui est inclus dans la messagerie professionnelle
                </h2>
                <ul className="space-y-3 text-sm text-[#CFC9E0]">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-[#D4A537] shrink-0 mt-1" />
                    <span>
                      Adresses personnalisées sur votre nom de domaine (exemple :{' '}
                      <span className="font-mono text-white">contact@votre-domaine.com</span>).
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-[#D4A537] shrink-0 mt-1" />
                    <span>
                      Enregistrements DNS SPF, DKIM et DMARC préparés pour renforcer la
                      délivrabilité de vos messages professionnels.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-[#D4A537] shrink-0 mt-1" />
                    <span>
                      Consultation sur navigateur web ainsi que sur smartphone et ordinateur via
                      IMAP / SMTP sécurisé.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-[#D4A537] shrink-0 mt-1" />
                    <span>
                      Suivi des boîtes actives et des échéances directement dans votre Espace Client
                      isolé sous Firebase Auth &amp; Firestore.
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#140F22] border border-[#7C3AED]/40 p-6 space-y-4">
              <h3 className="font-display text-xl font-bold text-white">
                Procédure de mise en service (Phase 1)
              </h3>
              <ol className="space-y-3 text-xs sm:text-sm text-[#DFD9EE]">
                <li>1. Choisissez votre nom de domaine ou reliez un domaine existant.</li>
                <li>2. Indiquez la liste des adresses souhaitées dans votre demande de commande.</li>
                <li>3. L&apos;administrateur valide le devis, confirme le paiement et livre vos accès.</li>
              </ol>
              <button
                type="button"
                onClick={() => onNavigate('render-pricing')}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#D4A537] hover:bg-[#E2B74B] text-[#09080E] text-sm font-semibold cursor-pointer"
              >
                Voir le fonctionnement des tarifs
              </button>
            </div>
          </div>
        )}

        {route === 'render-sites' && (
          <div className="space-y-10">
            {/* Formulaire libre & ouvert à tous pour créer et publier un site instantanément */}
            <div className="rounded-2xl bg-[#100D18] border border-[#D4A537]/45 p-6 sm:p-8 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D4A537]">
                    <Sparkles className="w-4 h-4" />
                    <span>Création libre · Aucune barrière sur Himara Render</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Créer et publier votre site web maintenant
                  </h2>
                  <p className="text-xs sm:text-sm text-[#CFC9E0] max-w-2xl">
                    Que rien n&apos;empêche quiconque de créer son site sur notre plateforme : visiteur,
                    membre, entreprise ou créateur, remplissez ce formulaire et obtenez votre adresse
                    en ligne <span className="font-mono text-[#D4A537]">/#sites/{computedPreviewSlug || 'votre-nom'}</span> en un clic.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLivePreview((p) => !p)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#D4A537]/50 text-xs font-semibold text-[#F0C75A] hover:bg-[#D4A537]/15 cursor-pointer shrink-0"
                >
                  <Eye className="w-4 h-4" />
                  <span>{showLivePreview ? 'Masquer l’aperçu en direct' : 'Aperçu en direct du site'}</span>
                </button>
              </div>

              {!allowOpenSiteBuilder ? (
                <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-4 text-xs sm:text-sm text-amber-100">
                  La création libre de sites web est temporairement mise en pause par l&apos;Administrateur.
                </div>
              ) : (
                <form onSubmit={(e) => void handlePublishFreeSite(e)} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#F0C75A] mb-1">
                        Modèle choisi *
                      </label>
                      <select
                        value={selectedTemplateId}
                        onChange={(e) => setSelectedTemplateId(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#07060B] border border-white/15 text-white text-xs sm:text-sm"
                      >
                        {RENDER_SITE_TEMPLATES.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.name} ({tpl.audience})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#F0C75A] mb-1">
                        Nom / Titre du site *
                      </label>
                      <input
                        type="text"
                        required
                        value={siteTitle}
                        onChange={(e) => setSiteTitle(e.target.value)}
                        placeholder="Ex. Cabinet Lumière & Conseil"
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-white/15 text-white placeholder:text-[#7E7699] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#F0C75A] mb-1">
                        Adresse personnalisée (/sites/…)
                      </label>
                      <input
                        type="text"
                        value={siteSlugInput}
                        onChange={(e) => setSiteSlugInput(e.target.value)}
                        placeholder={computedPreviewSlug || 'cabinet-lumiere'}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-white/15 text-white placeholder:text-[#7E7699] font-mono text-xs sm:text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Slogan / phrase d&apos;accroche
                      </label>
                      <input
                        type="text"
                        value={siteTagline}
                        onChange={(e) => setSiteTagline(e.target.value)}
                        placeholder="Ex. Solutions numériques, comptabilité et formation pour PME"
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-white/15 text-white placeholder:text-[#7E7699] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Secteur / Catégorie
                      </label>
                      <input
                        type="text"
                        value={siteCategory}
                        onChange={(e) => setSiteCategory(e.target.value)}
                        placeholder="Entreprise, Boutique, ONG, Média..."
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-white/15 text-white text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Présentation / À propos du site
                      </label>
                      <textarea
                        rows={4}
                        value={siteAboutText}
                        onChange={(e) => setSiteAboutText(e.target.value)}
                        placeholder="Décrivez votre activité, vos engagements et ce que vos visiteurs trouveront sur votre site..."
                        className="w-full p-3.5 rounded-xl bg-[#07060B] border border-white/15 text-white placeholder:text-[#7E7699] text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Services / Offres phares (une ligne par élément)
                      </label>
                      <textarea
                        rows={4}
                        value={siteServicesText}
                        onChange={(e) => setSiteServicesText(e.target.value)}
                        placeholder={'Création de visuels et identité\nAccompagnement client personnalisé\nLivraison rapide et suivi transparent'}
                        className="w-full p-3.5 rounded-xl bg-[#07060B] border border-white/15 text-white placeholder:text-[#7E7699] text-xs sm:text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Fondateur / Propriétaire
                      </label>
                      <input
                        type="text"
                        value={siteOwnerName}
                        onChange={(e) => setSiteOwnerName(e.target.value)}
                        placeholder="Votre nom ou organisation"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#07060B] border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        E-mail de contact
                      </label>
                      <input
                        type="email"
                        value={siteContactEmail}
                        onChange={(e) => {
                          setSiteContactEmail(e.target.value);
                          setSiteOwnerEmail(e.target.value);
                        }}
                        placeholder="contact@exemple.com"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#07060B] border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Téléphone
                      </label>
                      <input
                        type="tel"
                        value={siteContactPhone}
                        onChange={(e) => setSiteContactPhone(e.target.value)}
                        placeholder="+243 ..."
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#07060B] border border-white/15 text-white font-mono text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        WhatsApp (numéro ou lien)
                      </label>
                      <input
                        type="text"
                        value={siteWhatsapp}
                        onChange={(e) => setSiteWhatsapp(e.target.value)}
                        placeholder="+243 ..."
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#07060B] border border-white/15 text-white font-mono text-xs sm:text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Couleur principale
                      </label>
                      <div className="flex items-center gap-2 min-h-[44px] px-3 rounded-xl bg-[#07060B] border border-white/15">
                        <input
                          type="color"
                          value={sitePrimaryColor}
                          onChange={(e) => setSitePrimaryColor(e.target.value)}
                          className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                        />
                        <span className="font-mono text-xs text-white">{sitePrimaryColor}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Couleur d&apos;accent
                      </label>
                      <div className="flex items-center gap-2 min-h-[44px] px-3 rounded-xl bg-[#07060B] border border-white/15">
                        <input
                          type="color"
                          value={siteAccentColor}
                          onChange={(e) => setSiteAccentColor(e.target.value)}
                          className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                        />
                        <span className="font-mono text-xs text-white">{siteAccentColor}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Bouton d&apos;action (libellé &amp; lien optionnel)
                      </label>
                      <input
                        type="text"
                        value={siteCtaLabel}
                        onChange={(e) => setSiteCtaLabel(e.target.value)}
                        placeholder="Nous contacter"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#07060B] border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Image / bannière (fichier ou URL HTTPS)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={siteHeroImageUrl.startsWith('data:') ? 'Image chargée' : siteHeroImageUrl}
                          onChange={(e) => setSiteHeroImageUrl(e.target.value)}
                          placeholder="https://..."
                          className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#07060B] border border-white/15 text-white text-xs"
                        />
                        <label className="min-h-[44px] px-3 rounded-xl border border-[#D4A537]/50 text-[#D4A537] text-xs font-semibold inline-flex items-center cursor-pointer hover:bg-[#D4A537]/10">
                          Fichier
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                try {
                                  const dataUrl = await readImageAsDataUrl(file);
                                  setSiteHeroImageUrl(dataUrl);
                                } catch (err) {
                                  setSiteError(err instanceof Error ? err.message : 'Image invalide.');
                                }
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {siteCtaLabel.trim() && (
                    <div>
                      <label className="block text-xs font-bold text-[#CFC9E0] mb-1">
                        Lien du bouton d&apos;action (optionnel — ex. https://... ou laissez vide)
                      </label>
                      <input
                        type="url"
                        value={siteCtaUrl}
                        onChange={(e) => setSiteCtaUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-white/15 text-white font-mono text-xs sm:text-sm"
                      />
                    </div>
                  )}

                  {siteError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-400/50 bg-red-950/60 px-4 py-3 text-xs sm:text-sm text-red-100"
                    >
                      {siteError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={siteBusy}
                      className="min-h-[46px] px-6 rounded-xl bg-[#D4A537] hover:bg-[#E5B84B] text-[#09080E] text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <Globe className="w-4 h-4" />
                      <span>{siteBusy ? 'Publication en cours...' : 'Publier mon site gratuitement'}</span>
                    </button>
                    <span className="text-xs text-[#A79EC0] font-mono">
                      Adresse publique : /#sites/{computedPreviewSlug || 'mon-site'}
                    </span>
                  </div>
                </form>
              )}

              {createdSite && (
                <div className="rounded-xl bg-[#0E241A] border border-[#D4A537] p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#D4A537]">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>Site publié avec succès sur Himara Render !</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#E7E5DA]">
                    <strong>{createdSite.title}</strong> est immédiatement accessible en ligne à l&apos;adresse :{' '}
                    <span className="font-mono text-[#F0C75A]">/#sites/{createdSite.slug}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenSiteSlug) onOpenSiteSlug(createdSite.slug);
                        else if (typeof window !== 'undefined') window.location.hash = `#sites/${createdSite.slug}`;
                      }}
                      className="min-h-[44px] px-5 rounded-xl bg-[#D4A537] text-[#09080E] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Ouvrir mon site maintenant</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const url = `${getLiveBoutiqueUrl('')}/#sites/${createdSite.slug}`;
                        await copyTextSafely(url);
                        setCopiedSiteUrlSlug(createdSite.slug);
                        window.setTimeout(() => setCopiedSiteUrlSlug(null), 2500);
                      }}
                      className="min-h-[44px] px-4 rounded-xl border border-white/25 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:border-[#D4A537]"
                    >
                      {copiedSiteUrlSlug === createdSite.slug ? (
                        <>
                          <Check className="w-4 h-4 text-[#D4A537]" />
                          <span>Copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copier le lien du site</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {showLivePreview && (
                <div className="rounded-2xl overflow-hidden border border-[#D4A537]/50 bg-[#07060B] shadow-lg">
                  <div
                    className="p-6 sm:p-8 text-white space-y-2"
                    style={{
                      background: `linear-gradient(125deg, ${sitePrimaryColor} 0%, #09080E 100%)`,
                    }}
                  >
                    <span
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: siteAccentColor }}
                    >
                      Aperçu en direct · {siteCategory || 'Site Web'}
                    </span>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold">
                      {siteTitle.trim() || 'Nom de votre site'}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#E5E2EE]">
                      {siteTagline.trim() || 'Votre slogan professionnel affiché sur Himara Render.'}
                    </p>
                  </div>
                  <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm text-[#CFC9E0]">
                    <div className="space-y-2">
                      <div className="font-bold text-white">Présentation</div>
                      <p className="leading-relaxed">
                        {siteAboutText.trim() || 'Présentation de votre activité, équipe et mission.'}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <div className="font-bold text-white">Services / Points clés</div>
                      <ul className="space-y-1">
                        {(siteServicesText.trim()
                          ? siteServicesText.split(/\n|;/).map((s) => s.trim()).filter(Boolean)
                          : ['Service principal 1', 'Service principal 2']
                        ).map((srv, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: siteAccentColor }} />
                            <span>{srv}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Catalogue des 7 modèles professionnels */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 rounded-2xl bg-[#100D18] border border-white/10 p-4 space-y-2">
                <p className="text-xs font-medium text-[#D4A537] px-2 pt-1">
                  7 modèles professionnels (cliquez pour sélectionner dans le créateur)
                </p>
                {RENDER_SITE_TEMPLATES.map((tpl) => {
                  const active = tpl.id === activeTemplate.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      className={`w-full text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1D1433] border-[#D4A537] text-white'
                          : 'bg-[#09070F] border-white/10 text-[#CFC9E0] hover:border-[#7C3AED]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm">{tpl.name}</span>
                        <span className="font-mono text-[11px] text-[#D4A537]">
                          {tpl.exampleSlug}
                        </span>
                      </div>
                      <p className="text-xs text-[#9D95B5] mt-0.5">{tpl.audience}</p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7 rounded-2xl bg-[#100D18] border border-[#7C3AED]/40 p-6 space-y-5">
                <div className="overflow-hidden rounded-xl border border-white/10 aspect-[16/9]">
                  <ResilientImage
                    src={sitesStudioImg}
                    alt={`Aperçu conceptuel du modèle ${activeTemplate.name}`}
                    fallbackTitle={activeTemplate.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs text-[#D4A537]">
                      Modèle : {activeTemplate.audience}
                    </span>
                    <h2 className="font-display text-2xl font-bold text-white">
                      {activeTemplate.name}
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-[#C4B5FD]">
                    Exemple : {activeTemplate.exampleSlug}
                  </span>
                </div>
                <p className="text-sm text-[#CFC9E0] leading-relaxed">
                  {activeTemplate.description}
                </p>
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-white">Blocs inclus dans ce modèle :</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeTemplate.sections.map((sec) => (
                      <div
                        key={sec}
                        className="rounded-lg bg-[#07060B] border border-white/10 px-3.5 py-2.5 text-xs text-[#E7E3F3] flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#D4A537] shrink-0" />
                        <span>{sec}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Sites créés récemment sur Himara Render */}
            <div className="rounded-2xl bg-[#100D18] border border-white/10 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">
                    Sites publiés librement sur Himara Render ({publishedSites.length})
                  </h3>
                  <p className="text-xs text-[#A79EC0]">
                    Chaque site dispose de sa propre adresse directe /#sites/nom accessible 24/7.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadPublishedSites()}
                  className="min-h-[40px] px-3.5 rounded-xl border border-white/15 hover:border-[#D4A537] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${sitesLoading ? 'animate-spin' : ''}`} />
                  <span>Actualiser</span>
                </button>
              </div>

              {sitesLoading ? (
                <SkeletonLoader variant="card" count={3} dark />
              ) : publishedSites.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/20 p-6 text-center text-xs sm:text-sm text-[#A79EC0]">
                  Aucun site créé pour l&apos;instant. Remplissez le formulaire ci-dessus pour publier le tout premier site sur Himara Render.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {publishedSites.map((site) => (
                    <article
                      key={site.id}
                      className="rounded-xl bg-[#07060B] border border-white/12 hover:border-[#D4A537]/60 p-4 flex flex-col justify-between gap-3 transition-colors"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: site.primaryColor }}
                          />
                          <span className="font-mono text-[11px] text-[#D4A537] truncate flex-1">
                            /#sites/{site.slug}
                          </span>
                        </div>
                        <h4 className="font-display text-lg font-bold text-white truncate">
                          {site.title}
                        </h4>
                        <p className="text-xs text-[#CFC9E0] line-clamp-2">{site.tagline}</p>
                        <div className="text-[11px] text-[#9D95B5] truncate">
                          {site.ownerName} · {site.category}
                        </div>
                      </div>
                      <div className="pt-2 border-t border-white/10 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (onOpenSiteSlug) onOpenSiteSlug(site.slug);
                            else if (typeof window !== 'undefined') window.location.hash = `#sites/${site.slug}`;
                          }}
                          className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#D4A537] text-[#09080E] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Visiter le site</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const url = `${getLiveBoutiqueUrl('')}/#sites/${site.slug}`;
                            await copyTextSafely(url);
                            setCopiedSiteUrlSlug(site.slug);
                            window.setTimeout(() => setCopiedSiteUrlSlug(null), 2000);
                          }}
                          className="min-h-[40px] px-3 rounded-lg border border-white/20 text-white text-xs font-semibold cursor-pointer"
                          aria-label={`Copier le lien de ${site.title}`}
                        >
                          {copiedSiteUrlSlug === site.slug ? (
                            <Check className="w-3.5 h-3.5 text-[#D4A537]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {route === 'render-hosting' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-[#100D18] border border-white/10 p-6 space-y-3">
              <h2 className="font-display text-xl font-bold text-white">
                Une seule application pour des milliers de sites
              </h2>
              <p className="text-sm text-[#CFC9E0] leading-relaxed">
                Chaque site publié sous <span className="font-mono text-[#D4A537]">/sites/nom</span>{' '}
                ou rattaché à un domaine personnalisé est servi dynamiquement depuis la même
                plateforme centrale, sans multiplier les serveurs coûteux.
              </p>
            </div>
            <div className="rounded-2xl bg-[#100D18] border border-white/10 p-6 space-y-3">
              <h2 className="font-display text-xl font-bold text-white">
                Isolation par client et sauvegardes
              </h2>
              <p className="text-sm text-[#CFC9E0] leading-relaxed">
                Les contenus, médias et commandes sont cloisonnés par identifiant client sous
                Firebase Auth, Firestore et Storage, avec sauvegardes et journaux d&apos;audit.
              </p>
            </div>
            <div className="rounded-2xl bg-[#100D18] border border-white/10 p-6 space-y-3">
              <h2 className="font-display text-xl font-bold text-white">
                Adaptation ordinateur et téléphone
              </h2>
              <p className="text-sm text-[#CFC9E0] leading-relaxed">
                Tous les modèles et pages de service s&apos;adaptent automatiquement aux écrans
                larges de bureau ainsi qu&apos;aux téléphones mobiles.
              </p>
            </div>
            <div className="rounded-2xl bg-[#100D18] border border-white/10 p-6 space-y-3">
              <h2 className="font-display text-xl font-bold text-white">
                Supervision transparente sur /status
              </h2>
              <p className="text-sm text-[#CFC9E0] leading-relaxed">
                Consultez l&apos;état réel du serveur, de la base de données et des fournisseurs
                connectés sans indicateurs inventés.
              </p>
            </div>
          </div>
        )}

        {route === 'render-security' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-white/10 aspect-[4/3]">
              <ResilientImage
                src={securityVaultImg}
                alt="Bouclier et isolation Himara Render"
                fallbackTitle="Sécurité Himara Render"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-7 space-y-4">
              {RENDER_SERVICES.filter((s) => s.route === 'render-security').map((sec) => (
                <div
                  key={sec.id}
                  className="rounded-2xl bg-[#100D18] border border-[#7C3AED]/40 p-6 space-y-4"
                >
                  <h2 className="font-display text-2xl font-bold text-white">{sec.title}</h2>
                  <p className="text-sm text-[#CFC9E0] leading-relaxed">{sec.summary}</p>
                  <ul className="space-y-2.5 text-sm text-[#E7E3F3]">
                    {sec.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Lock className="w-4 h-4 text-[#D4A537] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-[#9D95B5] pt-2 border-t border-white/10">
                    {sec.phaseNote}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {route === 'render-pricing' && (
          <div className="space-y-8">
            <div className="rounded-2xl bg-[#151024] border border-[#D4A537]/55 p-6 space-y-2">
              <h2 className="font-display text-xl font-bold text-[#D4A537]">
                Engagement d&apos;honnêteté tarifaire
              </h2>
              <p className="text-sm text-[#EAE6F5] leading-relaxed">
                Conformément à la règle d&apos;honnêteté de Himara Render, aucun faux prix ni
                promotion fictive n&apos;est affiché ici. Les tarifs officiels (coût fournisseur +
                marge) sont pilotés par l&apos;administrateur et présentés avant toute confirmation.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {RENDER_HONEST_PRICING_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#100D18] border border-white/10 p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <h3 className="font-display text-xl font-bold text-white">{item.title}</h3>
                    <p className="text-xs font-medium text-[#C4B5FD]">{item.scope}</p>
                    <p className="text-sm text-[#CFC9E0] leading-relaxed">{item.details}</p>
                  </div>
                  <div className="pt-3 border-t border-white/10 text-xs font-medium text-[#D4A537]">
                    {item.pricingStatus}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-[#100D18] border border-white/10 p-6 space-y-3">
              <h3 className="font-display text-lg font-bold text-white">
                Statuts de commande en Phase 1 (manuelle)
              </h3>
              <p className="text-sm text-[#CFC9E0]">
                Toute demande de commande suit exclusivement les 5 statuts placés sous l&apos;autorité
                de l&apos;administrateur :{' '}
                <strong className="text-[#D4A537]">
                  reçue · en attente de paiement · payée · livrée · annulée
                </strong>
                . Aucune commande ResellerClub n&apos;est déclenchée sans paiement confirmé.
              </p>
            </div>
          </div>
        )}

        {/* Pied de page de service : navigation rapide */}
        <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('help-center')}
            className="min-h-[42px] px-4 rounded-lg border border-white/20 hover:border-[#D4A537] text-xs sm:text-sm font-medium text-white cursor-pointer"
          >
            Poser une question dans l&apos;Aide
          </button>
          <button
            type="button"
            onClick={() => onNavigate('render-home')}
            className="min-h-[42px] px-5 rounded-lg bg-[#6D28D9] hover:bg-[#7C3AED] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Revenir à la recherche de domaine</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}

interface PublicSiteViewerProps {
  slug: string;
  onNavigate: (route: PageRoute) => void;
}

export function PublicSiteViewer({ slug, onNavigate }: PublicSiteViewerProps) {
  const [site, setSite] = useState<PublicSiteRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void safeFetchJson<{ site?: PublicSiteRecord; error?: string }>(
      `/api/sites/${encodeURIComponent(slug)}`,
      undefined,
      1
    ).then((res) => {
      if (!active) return;
      if (res.ok && res.data?.site) {
        setSite(res.data.site);
      } else {
        setError(res.errorMessage || res.data?.error || 'Ce site est introuvable sur Himara Render.');
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <SkeletonLoader variant="banner" count={2} />
      </div>
    );
  }

  if (error || !site) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <div className="font-mono text-3xl font-bold text-[#D4A537]">404</div>
        <h1 className="font-display text-2xl font-bold">{error || 'Site introuvable'}</h1>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('render-sites')}
            className="min-h-[44px] px-5 rounded-xl bg-[#D4A537] text-[#09080E] text-xs font-bold cursor-pointer"
          >
            Créer votre propre site sur Himara Render
          </button>
          <button
            type="button"
            onClick={() => onNavigate('render-home')}
            className="min-h-[44px] px-5 rounded-xl border border-[#17231D]/25 dark:border-white/25 text-xs font-semibold cursor-pointer"
          >
            Retour à l&apos;accueil
          </button>
        </div>
      </div>
    );
  }

  const safeCtaUrl = sanitizeExternalUrl(site.ctaUrl);
  const shareUrl = `${getLiveBoutiqueUrl('')}/#sites/${site.slug}`;

  return (
    <div className="min-h-[75vh] bg-[#07060B] text-white">
      <div
        className="relative overflow-hidden border-b border-white/15"
        style={{
          background: `linear-gradient(125deg, ${site.primaryColor} 0%, #09080E 85%)`,
        }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('render-sites')}
              className="inline-flex items-center gap-1.5 text-[#F0C75A] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Créé sur Himara Render · l&apos;Okapi du monde</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await copyTextSafely(shareUrl);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2500);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black/40 border border-white/20 text-white cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#D4A537]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copié' : 'Partager ce site'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className={`${site.heroImageUrl ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
              <span
                className="inline-block text-xs font-bold uppercase tracking-wider"
                style={{ color: site.accentColor }}
              >
                {site.category} · {site.ownerName}
              </span>
              <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
                {site.title}
              </h1>
              <p className="text-sm sm:text-lg text-[#E5E2EE] leading-relaxed max-w-2xl">
                {site.tagline}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {safeCtaUrl && (
                  <a
                    href={safeCtaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ backgroundColor: site.accentColor }}
                    className="min-h-[44px] px-6 rounded-xl text-[#09080E] text-sm font-bold inline-flex items-center gap-2"
                  >
                    <span>{site.ctaLabel || 'En savoir plus'}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                {site.contactEmail && (
                  <a
                    href={`mailto:${site.contactEmail}`}
                    className="min-h-[44px] px-5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <Mail className="w-4 h-4" />
                    <span>{site.contactEmail}</span>
                  </a>
                )}
              </div>
            </div>
            {site.heroImageUrl && (
              <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-white/15 aspect-[4/3]">
                <ResilientImage
                  src={site.heroImageUrl}
                  alt={site.title}
                  fallbackTitle={site.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl bg-[#100D18] border border-white/10 p-6 space-y-3">
            <h2 className="font-display text-2xl font-bold">À propos de {site.title}</h2>
            <p className="text-sm text-[#CFC9E0] leading-relaxed whitespace-pre-line">
              {site.aboutText}
            </p>
          </div>

          {site.servicesList.length > 0 && (
            <div className="rounded-2xl bg-[#100D18] border border-white/10 p-6 space-y-4">
              <h2 className="font-display text-xl font-bold">Nos services &amp; points forts</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {site.servicesList.map((srv, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#07060B] border border-white/10 p-3.5 text-xs sm:text-sm text-[#E7E5DA] flex items-start gap-2.5"
                  >
                    <CheckCircle2
                      className="w-4 h-4 shrink-0 mt-0.5"
                      style={{ color: site.accentColor }}
                    />
                    <span>{srv}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-[#100D18] border border-[#D4A537]/40 p-6 space-y-4">
            <h3 className="font-display text-xl font-bold">Coordonnées</h3>
            <div className="space-y-3 text-xs sm:text-sm text-[#CFC9E0]">
              {site.contactEmail && (
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#D4A537] shrink-0" />
                  <a href={`mailto:${site.contactEmail}`} className="hover:underline break-all">
                    {site.contactEmail}
                  </a>
                </div>
              )}
              {site.contactPhone && (
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#D4A537] shrink-0" />
                  <span className="font-mono">{site.contactPhone}</span>
                </div>
              )}
              {site.whatsapp && (
                <div className="flex items-center gap-2.5">
                  <MessageCircle className="w-4 h-4 text-[#D4A537] shrink-0" />
                  <span className="font-mono">{site.whatsapp}</span>
                </div>
              )}
              {!site.contactEmail && !site.contactPhone && !site.whatsapp && (
                <p className="text-[#9D95B5]">
                  Propriétaire : {site.ownerName} · Hébergé sur Himara Render.
                </p>
              )}
            </div>
            <div className="pt-4 border-t border-white/10 text-[11px] text-[#9D95B5]">
              Site propulsé librement par <strong className="text-[#D4A537]">Himara Render</strong> · l&apos;Okapi du monde
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
