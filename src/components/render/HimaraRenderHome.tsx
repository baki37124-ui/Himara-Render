import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  Headphones,
  Layers,
  Link2,
  Lock,
  Mail,
  Monitor,
  Pause,
  Play,
  PlusCircle,
  Search,
  Server,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import heroBannerImg from '../../assets/images/himara_render_hero_1797162873166.jpg';
import sitesStudioImg from '../../assets/images/himara_render_sites_studio_1797162874259.jpg';
import securityVaultImg from '../../assets/images/himara_render_security_vault_1797162873476.jpg';
import {
  evaluateDomainInput,
  RENDER_SERVICES,
  RENDER_SITE_TEMPLATES,
  RENDER_SUPPORTED_EXTENSIONS,
  type DomainSyntaxEvaluation,
} from '../../data/himaraRenderData';
import {
  INITIAL_BRANCHES,
  INITIAL_CAROUSEL_BLOCKS,
  INITIAL_DESIGN_CONFIG,
  INITIAL_STORE_ITEMS,
  INITIAL_SYSTEM_CONFIG,
} from '../../data/himaraInitialData';
import { DASHBOARD_AMBIENT_VIDEOS, OFFICIAL_BOUTIQUE_URL } from '../../data/globalLanguagesAndCountries';
import { BRANCH_REGULATION_SPECS } from '../../data/himaraLegalCharter';
import type { KwitiTargetRoute } from '../../data/mrKwitiPrompts';
import type {
  BranchDefinition,
  CarouselBlockConfig,
  CarouselBlockId,
  DesignConfig,
  PageRoute,
  PlatformRole,
  RenderInfrastructureConfig,
  StoreItem,
  SystemConfig,
  VvipPromaxSlot,
} from '../../types/himara';
import { formatStorePrice } from '../../utils/formatPrice';
import { copyTextSafely, getLiveBoutiqueUrl, sanitizeExternalUrl } from '../../utils/himaraHelpers';
import { GlobalPresenceShowcase } from '../GlobalPresenceShowcase';
import { MweputiteVvipPromaxBanner } from '../MweputiteVvipPromaxBanner';
import { ResilientImage } from '../ResilientImage';
import {
  TableauActionsBar,
  type EmotionKey,
  type TableauReactionsMap,
  type UserEmotionsMap,
} from '../TableauActionsBar';

interface HimaraRenderHomeProps {
  initialDomainQuery?: string;
  vvipPromaxSlots?: VvipPromaxSlot[];
  items?: StoreItem[];
  branches?: BranchDefinition[];
  carouselBlocks?: CarouselBlockConfig[];
  system?: SystemConfig;
  design?: DesignConfig;
  currentRole?: PlatformRole;
  renderInfraConfig?: RenderInfrastructureConfig | null;
  reactionsMap?: TableauReactionsMap;
  userEmotionsMap?: UserEmotionsMap;
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  onAddToCart?: (item: StoreItem) => void;
  onRenewVvipPromax?: (slotId: string) => Promise<void>;
  onOpenKwitiAgent?: (targetRoute: KwitiTargetRoute) => void;
  onDomainSearchSubmit?: (domainQuery: string) => void;
  onNavigate: (
    route: PageRoute,
    opts?: {
      branchId?: string;
      itemId?: string;
      jobsTab?: 'browse' | 'publish' | 'apply';
      jobOfferId?: string;
      shopSlug?: string;
    }
  ) => void;
}

const RENDER_CAROUSEL_BACKDROPS: Record<string, string> = {
  'bloc-1-vvip': '/assets/aistudio/images__56__34bbe7d6.jpeg',
  'bloc-2-vip': '/assets/aistudio/images__53__dc0480fb.jpeg',
  'bloc-3-app-pop': '/assets/aistudio/images__54__5d39f717.jpeg',
  'bloc-4-app-new': '/assets/aistudio/images__55__058d6c9c.jpeg',
  'bloc-5-kiosque-books': '/assets/aistudio/images__49__16a3c999.jpeg',
  'bloc-6-kiosque-other': '/assets/aistudio/images__51__cef744fd.jpeg',
};

function isNdotoPriorityItem(item: StoreItem): boolean {
  return (
    item.id === 'book-ndoto' ||
    item.title.trim().toLowerCase() === 'ndoto' ||
    item.code === 'L9'
  );
}

function padCarouselListToFour(
  preferred: StoreItem[],
  fallbackPool: StoreItem[],
  targetCount = 8
): StoreItem[] {
  const result: StoreItem[] = [];
  const seen = new Set<string>();
  for (const it of preferred) {
    if (!seen.has(it.id)) {
      seen.add(it.id);
      result.push(it);
    }
  }
  for (const it of fallbackPool) {
    if (result.length >= targetCount && result.length % 4 === 0) break;
    if (!seen.has(it.id)) {
      seen.add(it.id);
      result.push(it);
    }
  }
  while (result.length > 0 && result.length % 4 !== 0) {
    result.push(result[result.length % preferred.length || 0]);
  }
  return result;
}

function findStoreItemExternalUrl(item: StoreItem): string {
  const specs = item.technicalSpecs ?? {};
  const candidates = [
    specs['Lien officiel'],
    specs['Site web'],
    specs['URL'],
    specs['Lien'],
    specs['Source'],
  ];
  for (const c of candidates) {
    const clean = sanitizeExternalUrl(c);
    if (clean) return clean;
  }
  return '';
}

function slugifySiteName(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split('.')[0]
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'votre-projet';
}

function recommendedExtForTemplate(templateId: string): string {
  if (templateId === 'eglise' || templateId === 'ecole') return '.org';
  if (templateId === 'boutique') return '.store';
  return '.com';
}

const PROMO_BUNDLES = [
  {
    id: 'vitrine',
    index: '01',
    name: 'Essentiel Vitrine',
    tagline: 'Pour démarrer immédiatement sur une adresse claire',
    highlight: false,
    includes: [
      'Choix libre parmi les 7 modèles métiers',
      'Publication sur /sites/votre-nom (ordinateur & mobile)',
      'Certificat SSL/TLS HTTPS automatique',
      'Isolation stricte de votre espace client sous Firebase',
    ],
    ctaLabel: 'Explorer les modèles',
    ctaRoute: 'render-sites' as PageRoute,
  },
  {
    id: 'presence-pro',
    index: '02',
    name: 'Présence Pro Complète',
    tagline: 'Identité complète avec votre nom de domaine et vos e-mails',
    highlight: true,
    includes: [
      'Tout le socle Essentiel Vitrine inclus',
      'Nom de domaine officiel (.com, .org, .cd, .net, .africa)',
      'Boîtes e-mail professionnelles (contact@, direction@)',
      'Configuration DNS (SPF, DKIM, DMARC) et hébergement géré',
    ],
    ctaLabel: 'Préparer mon domaine',
    ctaRoute: 'render-domains' as PageRoute,
  },
  {
    id: 'rayonnement',
    index: '03',
    name: 'Organisation & Visibilité',
    tagline: 'Conçu pour les projets validés souhaitant rayonner',
    highlight: false,
    includes: [
      'Domaine + Messagerie pro + Site complet + SSL',
      'Validation administrative et promotion dans Mweputite VVIP Promax',
      'Sauvegardes chiffrées et suivi d’échéances centralisé',
      'Accompagnement humain et validation manuelle Phase 1',
    ],
    ctaLabel: 'Voir la transparence tarifaire',
    ctaRoute: 'render-pricing' as PageRoute,
  },
];

export function HimaraRenderHome({
  initialDomainQuery = '',
  vvipPromaxSlots = [],
  items = INITIAL_STORE_ITEMS,
  branches = INITIAL_BRANCHES,
  carouselBlocks = INITIAL_CAROUSEL_BLOCKS,
  system = INITIAL_SYSTEM_CONFIG,
  design = INITIAL_DESIGN_CONFIG,
  currentRole = 'Visiteur',
  renderInfraConfig = null,
  reactionsMap = {},
  userEmotionsMap = {},
  onToggleEmotion,
  onAddToCart,
  onRenewVvipPromax,
  onOpenKwitiAgent,
  onDomainSearchSubmit,
  onNavigate,
}: HimaraRenderHomeProps) {
  const [domainInput, setDomainInput] = useState(initialDomainQuery);
  const [selectedExt, setSelectedExt] = useState('.com');
  const [evaluation, setEvaluation] = useState<DomainSyntaxEvaluation | null>(() =>
    initialDomainQuery ? evaluateDomainInput(initialDomainQuery, '.com') : null
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('boutique');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  const [blockPages, setBlockPages] = useState<Record<CarouselBlockId, number>>({});
  const [hoveredBlock, setHoveredBlock] = useState<CarouselBlockId | null>(null);
  const [carouselsPaused, setCarouselsPaused] = useState(false);
  const [passerellesPaused, setPasserellesPaused] = useState(false);
  const [copiedBranchId, setCopiedBranchId] = useState<string | null>(null);
  const [copiedItemId, setCopiedItemId] = useState<string | null>(null);

  const liveOrigin = getLiveBoutiqueUrl(OFFICIAL_BOUTIQUE_URL).replace(/\/$/, '');

  const publishedItems = useMemo(
    () => items.filter((item) => !item.status || item.status === 'Publié'),
    [items]
  );
  const animateSmooth = design.smoothAnimations !== false;
  const cardRadius = design.cornerStyle === 'sharp' ? 'rounded-md' : 'rounded-xl';

  const activeExtensionsList = useMemo(() => {
    if (renderInfraConfig?.activeExtensions && renderInfraConfig.activeExtensions.length > 0) {
      return renderInfraConfig.activeExtensions.map((tld) => ({
        tld,
        label: `Extension ${tld}`,
      }));
    }
    return RENDER_SUPPORTED_EXTENSIONS;
  }, [renderInfraConfig?.activeExtensions]);

  const activeTemplate = useMemo(
    () => RENDER_SITE_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? RENDER_SITE_TEMPLATES[0],
    [selectedTemplateId]
  );

  const liveBrandSlug = useMemo(
    () => slugifySiteName(domainInput || activeTemplate.exampleSlug.replace('/sites/', '')),
    [domainInput, activeTemplate.exampleSlug]
  );

  const liveDomainPreview = useMemo(() => {
    const cleaned = domainInput.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
    if (cleaned && cleaned.includes('.')) return cleaned.split('/')[0];
    if (cleaned) return `${slugifySiteName(cleaned)}${selectedExt}`;
    return `${liveBrandSlug}${selectedExt}`;
  }, [domainInput, selectedExt, liveBrandSlug]);

  const liveEmailPreview = `contact@${liveDomainPreview}`;
  const liveSiteUrlPreview = `/sites/${liveBrandSlug}`;

  const getBranchLabel = (branchId: string) => {
    if (branchId === 'app') return "Himara App's";
    if (branchId === 'kiosque') return 'Himara Kiosque';
    if (branchId === 'evenement') return 'Himara Événement';
    if (branchId === 'emplois') return 'Himara Emplois';
    return branches.find((b) => b.id === branchId)?.name ?? branchId;
  };

  const getCarouselBlockItems = (blockId: CarouselBlockId) => {
    const isUserPub = (item: StoreItem) =>
      item.id.startsWith('app-custom-') ||
      item.id.startsWith('kiosque-custom-') ||
      item.id.startsWith('event-custom-') ||
      item.id.startsWith('custom-item-') ||
      item.id.startsWith('ai-item-');

    const matched = publishedItems.filter((item) => {
      if (blockId === 'bloc-1-vvip' && (isNdotoPriorityItem(item) || isUserPub(item))) {
        return true;
      }
      if (item.blocks.includes(blockId)) return true;
      if (
        blockId === 'bloc-4-app-new' &&
        item.branch === 'app' &&
        (item.blocks.includes('bloc-5-nouveautes') || item.blocks.includes('nouveautes'))
      ) {
        return true;
      }
      if (
        blockId === 'bloc-5-kiosque-books' &&
        (item.blocks.includes('bloc-4-kiosque-pop') ||
          (item.branch === 'kiosque' && item.blocks.includes('selection')))
      ) {
        return true;
      }
      if (
        blockId === 'bloc-6-kiosque-other' &&
        (item.blocks.includes('bloc-6-selection') || item.branch === 'evenement')
      ) {
        return true;
      }
      return false;
    });

    const getPriority = (item: StoreItem) =>
      isNdotoPriorityItem(item) ? 2 : isUserPub(item) ? 1 : 0;
    const sorted = [...matched].sort((a, b) => getPriority(b) - getPriority(a));
    return padCarouselListToFour(sorted, publishedItems, 8);
  };

  useEffect(() => {
    setBlockPages({});
  }, [publishedItems.length]);

  useEffect(() => {
    if (!animateSmooth || carouselsPaused) return;
    const timers: number[] = [];
    const configuredSec = renderInfraConfig?.carouselAutoScrollSec;

    carouselBlocks
      .filter((b) => b.visible)
      .slice(0, 6)
      .forEach((block) => {
        const blockItems = getCarouselBlockItems(block.id);
        const totalPages = Math.max(1, Math.ceil(blockItems.length / 4));
        if (totalPages <= 1) return;

        const intervalMs = Math.max(3, configuredSec || block.autoIntervalSec || 6) * 1000;
        const t = window.setInterval(() => {
          if (hoveredBlock === block.id) return;
          setBlockPages((prev) => ({
            ...prev,
            [block.id]: ((prev[block.id] ?? 0) + 1) % totalPages,
          }));
        }, intervalMs);
        timers.push(t);
      });

    return () => timers.forEach((t) => window.clearInterval(t));
  }, [animateSmooth, carouselsPaused, carouselBlocks, publishedItems, hoveredBlock, renderInfraConfig?.carouselAutoScrollSec]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const res = evaluateDomainInput(domainInput, selectedExt);
    setEvaluation(res);
    if (res.valid && onDomainSearchSubmit) {
      onDomainSearchSubmit(res.normalized);
    }
  };

  const handleQuickExt = (ext: string) => {
    setSelectedExt(ext);
    if (domainInput.trim()) {
      const baseOnly = domainInput.trim().split('.')[0];
      const next = `${baseOnly}${ext}`;
      setDomainInput(next);
      const res = evaluateDomainInput(next, ext);
      setEvaluation(res);
      if (res.valid && onDomainSearchSubmit) {
        onDomainSearchSubmit(res.normalized);
      }
    }
  };

  const handleSelectAdvisorGoal = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const suggestedExt = recommendedExtForTemplate(templateId);
    setSelectedExt(suggestedExt);
    if (domainInput.trim() && !domainInput.includes('.')) {
      const candidate = `${slugifySiteName(domainInput)}${suggestedExt}`;
      const res = evaluateDomainInput(candidate, suggestedExt);
      setEvaluation(res);
    }
  };

  const getServiceIcon = (id: string) => {
    switch (id) {
      case 'domains':
        return Globe;
      case 'email':
        return Mail;
      case 'sites':
        return Layers;
      case 'hosting':
        return Server;
      default:
        return ShieldCheck;
    }
  };

  const visibleCarouselBlocks = carouselBlocks.filter((b) => b.visible).slice(0, 6);
  const heroKicker =
    renderInfraConfig?.heroKicker || 'Himara Render · Sites web · Domaines · E-mails pro · Hébergement SSL';
  const heroTitle =
    renderInfraConfig?.heroTitle ||
    'Donnez à votre marque un site élégant, un domaine officiel et une messagerie pro';
  const heroSubtitle =
    renderInfraConfig?.heroSubtitle ||
    'Conçu en français pour les entreprises, boutiques, églises, écoles, restaurants et créateurs. Une seule plateforme unifiée pour lancer votre présence sur ordinateur et téléphone.';
  const pricingPolicyNote =
    renderInfraConfig?.pricingPolicyNote ||
    'Transparence intégrale : les tarifs officiels et devis sont validés par l’Administrateur selon le registre (aucun prix fictif).';

  const renderProducts: {
    label: string;
    route: PageRoute;
    primary?: boolean;
  }[] = [
    { label: 'Domaine', route: 'render-domains', primary: true },
    { label: 'Site web', route: 'render-sites', primary: true },
    { label: 'E-mail personnalisé', route: 'render-email', primary: true },
    { label: "Himara App's", route: 'render-apps', primary: true },
    { label: 'Himara Kiosque', route: 'kiosque-branch', primary: true },
    { label: 'Himara Événement', route: 'event-branch', primary: true },
    { label: 'Himara Emplois', route: 'jobs', primary: true },
    { label: 'Hébergement SSL', route: 'render-hosting', primary: true },
    { label: 'Sécurité', route: 'render-security', primary: true },
    { label: 'Tarifs', route: 'render-pricing', primary: true },
    { label: 'Publier', route: 'publish-select', primary: false },
  ];

  const officialRenderBranches = [
    {
      spec: BRANCH_REGULATION_SPECS.app,
      countLabel: `${publishedItems.filter((i) => i.branch === 'app').length} apps certifiées`,
      backdropImg: '/assets/aistudio/images__49__16a3c999.jpeg',
      videoSrc: DASHBOARD_AMBIENT_VIDEOS[0].src,
      icon: Smartphone,
      highlights: "Play Store de l'Okapi · SHA-256 · Liens App Store · Reçus QR",
    },
    {
      spec: BRANCH_REGULATION_SPECS.kiosque,
      countLabel: `${publishedItems.filter((i) => i.branch === 'kiosque').length} livres & œuvres`,
      backdropImg: '/assets/aistudio/ndoto-couverture-1600x2400_888f7043.png',
      videoSrc: DASHBOARD_AMBIENT_VIDEOS[1].src,
      icon: BookOpen,
      highlights: 'NDOTO (Fabrice Mwepu) · ISBN-13 gratuit · Certificat HIM-DROITS',
    },
    {
      spec: BRANCH_REGULATION_SPECS.evenement,
      countLabel: `${publishedItems.filter((i) => i.branch === 'evenement').length} événements actifs`,
      backdropImg: '/assets/aistudio/images__51__cef744fd.jpeg',
      videoSrc: DASHBOARD_AMBIENT_VIDEOS[0].src,
      icon: Calendar,
      highlights: 'Forums, galas, formations · Billetterie QR Code HIM-EVT',
    },
    {
      spec: BRANCH_REGULATION_SPECS.emplois,
      countLabel: 'Recrutement éthique · 0 $',
      backdropImg: '/assets/aistudio/images__52__0eeaf907.jpeg',
      videoSrc: DASHBOARD_AMBIENT_VIDEOS[1].src,
      icon: Briefcase,
      highlights: 'Offres vérifiées · Candidatures 0 $ · Accusés PDF + Code QR',
    },
  ];

  return (
    <div className="bg-[#060916] text-[#F4F6FC]">
      {/* 1. TABLEAU DE BORD PRINCIPAL — LES 2 VIDÉOS COUVRENT TOUT LE FOND (MODÈLE CAPTURE) */}
      <section
        id="main-dashboard"
        aria-label="Tableau de bord principal Himara Render"
        className="relative overflow-hidden text-[#F4F3EB] pt-8 pb-12 md:pt-12 md:pb-14 bg-[#060916]"
      >
        {/* Fond double vidéo côte à côte couvrant l'intégralité du tableau de bord principal */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          <div className="w-full h-full grid grid-cols-2">
            {DASHBOARD_AMBIENT_VIDEOS.map((vid) => (
              <video
                key={`render-bg-${vid.id}`}
                src={vid.src}
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-full object-cover opacity-90"
              />
            ))}
          </div>
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(155deg, rgba(6, 12, 24, 0.52) 0%, rgba(8, 22, 34, 0.34) 50%, rgba(6, 12, 24, 0.62) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 max-w-[1380px] mx-auto px-4 md:px-8 space-y-5">
          <motion.div
            initial={animateSmooth ? { opacity: 0, y: 14 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="max-w-4xl space-y-4 py-1"
          >
            <div className="inline-flex flex-col">
              <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-white leading-none">
                Himara Render
              </span>
              <span className="text-xs font-medium tracking-wide text-[#D4A537] mt-0.5">
                l&apos;Okapi du monde
              </span>
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4A537]">
              {heroKicker}
            </p>
            <h1
              className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              Nos produits : domaine, site web, e-mail personnalisé et plus encore
            </h1>
            <p className="text-sm sm:text-base md:text-lg text-[#E6ECF8] leading-relaxed max-w-2xl">
              {heroSubtitle}
            </p>

            {/* Boutons Nos Produits (style capture) */}
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D4A537]">
                Nos produits Himara Render
              </p>
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                {renderProducts.map((prod) => (
                  <button
                    key={prod.label}
                    type="button"
                    onClick={() => onNavigate(prod.route)}
                    className={
                      prod.primary
                        ? 'min-h-[40px] sm:min-h-[42px] px-4 sm:px-5 py-2 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#0E151B] text-xs sm:text-sm font-semibold transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer shadow-sm'
                        : 'min-h-[40px] sm:min-h-[42px] px-4 sm:px-5 py-2 rounded-full border border-white/45 bg-[#060916]/45 text-white hover:bg-white/15 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer'
                    }
                  >
                    {prod.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Liens rapides de sections en typographie éditoriale */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-[#E7E5DA]/90">
              {[
                { targetId: 'mweputite-vvip-promax', label: 'Mweputite « VVIP Promax »' },
                { targetId: 'render-carousels', label: 'Publications & Carrousels' },
                { targetId: 'render-orientation', label: 'Simulateur & 7 modèles' },
                { targetId: 'render-bundles', label: 'Offres & Domaines' },
                { targetId: 'render-services', label: 'Services' },
              ].map((anchor) => (
                <button
                  key={anchor.targetId}
                  type="button"
                  onClick={() =>
                    document
                      .getElementById(anchor.targetId)
                      ?.scrollIntoView({ behavior: animateSmooth ? 'smooth' : 'auto', block: 'start' })
                  }
                  className="hover:text-[#D4A537] hover:underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {anchor.label}
                </button>
              ))}
            </div>

            {/* Nos 3 IA Mr Kwiti */}
            <div className="pt-4 mt-2 border-t border-white/15 flex flex-wrap items-center gap-4 sm:gap-5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E7E5DA]/90">
                Nos 3 IA Mr Kwiti :
              </span>
              <div className="flex items-center gap-4">
                {[
                  {
                    id: 'messagerie' as KwitiTargetRoute,
                    shortLabel: 'Messagerie',
                    title: 'Mr Kwiti Messagerie — Messages, e-mails et WhatsApp',
                    icon: Mail,
                    toneClass: 'bg-black/75 text-[#D4A537]',
                  },
                  {
                    id: 'support' as KwitiTargetRoute,
                    shortLabel: 'Assistance',
                    title: 'Mr Kwiti Assistance clientèle — Support et litiges',
                    icon: Headphones,
                    toneClass: 'bg-[#113B2B]/90 text-[#D4A537]',
                  },
                  {
                    id: 'innovation' as KwitiTargetRoute,
                    shortLabel: 'Innovation',
                    title: 'Mr Kwiti Innovation — Projets web, domaines et infrastructure',
                    icon: Sparkles,
                    toneClass: 'bg-[#1C1510]/90 text-[#D4A537]',
                  },
                ].map((agent) => {
                  const Icon = agent.icon;
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      title={agent.title}
                      aria-label={agent.title}
                      onClick={() =>
                        onOpenKwitiAgent
                          ? onOpenKwitiAgent(agent.id)
                          : onNavigate('help-center')
                      }
                      className="group flex flex-col items-center gap-1.5 cursor-pointer focus-visible:outline-none"
                    >
                      <span
                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border border-[#D4A537] ${agent.toneClass} group-hover:bg-[#D4A537] group-hover:text-[#111312] shadow-lg group-hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center`}
                      >
                        <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                      </span>
                      <span className="text-[11px] font-semibold text-white group-hover:text-[#D4A537] transition-colors">
                        {agent.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>

          {/* Présence RDC & Monde intégrée au bas du tableau de bord principal */}
          <div className="border-t border-white/15 pt-2">
            <GlobalPresenceShowcase
              primaryColor="#060916"
              accentColor="#D4A537"
              cardRadius="rounded-xl"
              animateSmooth={animateSmooth}
              containerClass="max-w-[1380px]"
              embedded
            />
          </div>

          {/* Quatre branches officielles dépendant directement de Himara Render (avec vidéos & liens directs) */}
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F0C75A]">
                  Architecture directe sous Himara Render · Passerelles en défilement doux
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Nos 4 branches officielles — Passerelles, règlements &amp; reçus QR
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPasserellesPaused((p) => !p)}
                  aria-label={passerellesPaused ? 'Reprendre le défilement des 4 passerelles' : 'Mettre en pause le défilement des 4 passerelles'}
                  className="min-h-[38px] px-3.5 rounded-full border border-white/25 bg-[#080E1E]/80 hover:border-[#D4A537] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {passerellesPaused ? (
                    <Play className="w-3.5 h-3.5 text-[#D4A537]" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 text-[#D4A537]" />
                  )}
                  <span>{passerellesPaused ? 'Reprendre' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('publish-select')}
                  className="min-h-[38px] px-4 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#0E151B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Publier sur une branche</span>
                </button>
              </div>
            </div>

            <div className="himara-passerelle-viewport py-1">
              <div
                className="himara-passerelle-track"
                data-paused={passerellesPaused || !animateSmooth ? 'true' : 'false'}
              >
                {[...officialRenderBranches, ...officialRenderBranches].map((entry, idx) => {
                  const Icon = entry.icon;
                  const branchUrl = `${liveOrigin}/${entry.spec.hashPath}`;
                  const copied = copiedBranchId === `${entry.spec.branchId}-${idx}`;
                  const isDup = idx >= officialRenderBranches.length;
                  return (
                    <div
                      key={`${entry.spec.branchId}-gw-${idx}`}
                      aria-hidden={isDup ? true : undefined}
                      className="w-[290px] sm:w-[325px] shrink-0 relative overflow-hidden rounded-2xl border border-[#D4A537]/45 bg-[#080E1E] p-4 flex flex-col justify-between gap-3 shadow-xl group"
                    >
                      <video
                        src={entry.videoSrc}
                        autoPlay
                        loop
                        muted
                        playsInline
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover opacity-35 group-hover:opacity-45 transition-opacity pointer-events-none"
                      />
                      <img
                        src={entry.backdropImg}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-screen pointer-events-none"
                      />
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background:
                            'linear-gradient(165deg, rgba(6, 12, 24, 0.88) 0%, rgba(12, 34, 28, 0.82) 100%)',
                        }}
                        aria-hidden="true"
                      />

                      <div className="relative z-10 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#F0C75A]">
                            <Icon className="w-4 h-4" />
                            <span>{entry.spec.branchName}</span>
                          </span>
                          <span className="font-mono text-[#C7D0EA]">{entry.countLabel}</span>
                        </div>
                        <p className="text-xs text-white font-semibold leading-snug">
                          {entry.highlights}
                        </p>
                        <p className="text-[11px] text-[#DCE3DC] leading-relaxed line-clamp-2">
                          {entry.spec.tagline}
                        </p>
                      </div>

                      <div className="relative z-10 space-y-2 pt-2 border-t border-white/15">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <a
                              href={`/${entry.spec.hashPath}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onNavigate(entry.spec.route);
                              }}
                              tabIndex={isDup ? -1 : undefined}
                              title={`Ouvrir ${entry.spec.branchName}`}
                              aria-label={`Ouvrir ${entry.spec.branchName}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-black/55 border border-[#D4A537]/45 text-[#D4A537] hover:bg-[#D4A537] hover:text-[#070914] transition-colors"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              tabIndex={isDup ? -1 : undefined}
                              onClick={async () => {
                                const ok = await copyTextSafely(branchUrl);
                                if (ok) {
                                  setCopiedBranchId(`${entry.spec.branchId}-${idx}`);
                                  window.setTimeout(() => setCopiedBranchId(null), 2000);
                                }
                              }}
                              title={`Copier le lien ${entry.spec.branchName}`}
                              aria-label={`Copier le lien ${entry.spec.branchName}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-black/55 border border-white/20 text-white hover:border-[#D4A537] hover:text-[#D4A537] transition-colors cursor-pointer"
                            >
                              {copied ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          <button
                            type="button"
                            tabIndex={isDup ? -1 : undefined}
                            onClick={() => onNavigate(entry.spec.route)}
                            className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <span>Entrer</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Séparateur doré Okapi identique au modèle */}
      {design.showOkapiDecor !== false && (
        <div className="okapi-divider bg-[#060916]" aria-hidden="true" />
      )}

      {/* 2. PANNEAU MWEPUTITE « VVIP PROMAX » — SECTION DISTINCTE ET SÉPARÉE */}
      <div
        id="mweputite-vvip-promax"
        className="border-b border-[#D4A537]/25 bg-[#050814]"
      >
        <MweputiteVvipPromaxBanner
          theme="render"
          slots={vvipPromaxSlots}
          items={items}
          branches={branches}
          system={system}
          accentColor="#D4A537"
          primaryColor="#18234A"
          cardRadius="rounded-2xl"
          animateSmooth={animateSmooth}
          containerClass="max-w-[1380px]"
          reactionsMap={reactionsMap}
          userEmotionsMap={userEmotionsMap}
          onToggleEmotion={onToggleEmotion}
          onRenewSlot={onRenewVvipPromax ?? (async () => {})}
          onNavigate={onNavigate}
        />
      </div>

      {/* 2. CARROUSELS EN DÉFILEMENT CONTINU SUR HIMARA RENDER */}
      {visibleCarouselBlocks.length > 0 && (
        <section
          id="render-carousels"
          className="border-b border-white/10 bg-[#060916]"
        >
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-xs font-semibold tracking-wider text-[#D4A537]">
                  Vitrine en défilement continu · {visibleCarouselBlocks.length} carrousels actifs
                </p>
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold text-white"
                  style={{ textWrap: 'balance' }}
                >
                  Publications, applications, œuvres &amp; vitrines en rotation
                </h2>
                <p className="text-xs sm:text-sm text-[#B8C2E0]">
                  Synchronisés en temps réel sur l&apos;infrastructure Himara Render (App&apos;s, Kiosque, Événement, Emplois) et pilotés par l&apos;Administrateur (rythme de défilement :{' '}
                  <span className="font-mono tabular-nums text-[#D4A537]">
                    {renderInfraConfig?.carouselAutoScrollSec ?? 5}s
                  </span>
                  ).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setCarouselsPaused((p) => !p)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-white/15 bg-[#0C1126] hover:border-[#D4A537] text-white text-xs font-semibold cursor-pointer"
                >
                  {carouselsPaused ? (
                    <Play className="w-3.5 h-3.5 text-[#D4A537]" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 text-[#D4A537]" />
                  )}
                  <span>{carouselsPaused ? 'Reprendre le défilement' : 'Pause défilement'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('publish-select')}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914] text-xs font-bold cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Publier maintenant</span>
                </button>
              </div>
            </div>

            <div className="space-y-10">
              {visibleCarouselBlocks.map((block) => {
                const blockItems = getCarouselBlockItems(block.id);
                const totalPages = Math.max(1, Math.ceil(blockItems.length / 4));
                const currentPage = Math.min(blockPages[block.id] ?? 0, totalPages - 1);
                const visibleFour = blockItems.slice(currentPage * 4, currentPage * 4 + 4);
                const bannerPhoto =
                  RENDER_CAROUSEL_BACKDROPS[block.id] ??
                  '/assets/aistudio/images__56__34bbe7d6.jpeg';

                return (
                  <div
                    key={block.id}
                    onMouseEnter={() => setHoveredBlock(block.id)}
                    onMouseLeave={() => setHoveredBlock(null)}
                    className={`${cardRadius} bg-[#0B1024] border border-white/10 overflow-hidden shadow-lg`}
                  >
                    <div className="relative h-24 sm:h-28 overflow-hidden text-white px-5 sm:px-7 py-4 flex items-end justify-between gap-4 border-b border-white/10">
                      <img
                        src={bannerPhoto}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover opacity-50"
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(105deg, rgba(6, 9, 22, 0.94) 0%, rgba(16, 23, 52, 0.80) 60%, rgba(6, 9, 22, 0.88) 100%)',
                        }}
                        aria-hidden="true"
                      />
                      <div className="relative z-10 min-w-0">
                        <span className="text-[11px] font-bold tracking-wider uppercase block text-[#D4A537]">
                          {block.badge}
                        </span>
                        <h3 className="font-display text-lg sm:text-2xl font-bold text-white truncate">
                          {block.title}
                        </h3>
                        <p className="text-xs text-[#C7D0EA] truncate">{block.subtitle}</p>
                      </div>

                      <div className="relative z-10 flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setBlockPages((prev) => ({
                              ...prev,
                              [block.id]: (currentPage - 1 + totalPages) % totalPages,
                            }))
                          }
                          aria-label={`Page précédente pour ${block.title}`}
                          className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 border border-white/25 flex items-center justify-center text-white cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="font-mono text-xs tabular-nums text-[#D4A537] px-1.5">
                          {currentPage + 1} / {totalPages}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setBlockPages((prev) => ({
                              ...prev,
                              [block.id]: (currentPage + 1) % totalPages,
                            }))
                          }
                          aria-label={`Page suivante pour ${block.title}`}
                          className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 border border-white/25 flex items-center justify-center text-white cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {visibleFour.length === 0 ? (
                      <div className="p-8 text-center text-sm text-[#9AA6C8]">
                        Aucune publication dans ce bloc pour le moment.
                      </div>
                    ) : (
                      <div className="p-4 sm:p-6 overflow-hidden">
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={`${block.id}-render-page-${currentPage}`}
                            initial={animateSmooth ? { opacity: 0, x: 14 } : false}
                            animate={{ opacity: 1, x: 0 }}
                            exit={animateSmooth ? { opacity: 0, x: -14 } : undefined}
                            transition={{ duration: 0.28, ease: 'easeOut' }}
                            className="grid grid-cols-1 md:grid-cols-2 gap-5"
                          >
                            {visibleFour.map((item, itemIdx) => {
                              const branchLabel = getBranchLabel(item.branch);
                              const heroPhoto = item.coverImageUrl || '';
                              return (
                                <article
                                  key={`${block.id}-${currentPage}-${item.id}-${itemIdx}`}
                                  className="rounded-xl group bg-[#070B19] border border-white/10 hover:border-[#D4A537]/70 overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5"
                                >
                                  <button
                                    type="button"
                                    onClick={() => onNavigate('product-detail', { itemId: item.id })}
                                    className="w-full overflow-hidden bg-[#0E1329] text-left cursor-pointer border-b border-white/10"
                                  >
                                    <ResilientImage
                                      src={heroPhoto}
                                      alt={item.title}
                                      fallbackTitle={item.title}
                                      fallbackCode={item.code}
                                      branch={item.branch}
                                      className="block w-full h-56 sm:h-64 object-contain mx-auto group-hover:scale-[1.01] transition-transform duration-500"
                                    />
                                    <div className="px-4 py-2 bg-[#101633] text-white flex items-center justify-between gap-3 border-t border-white/10">
                                      <div className="text-xs font-medium text-[#C7D0EA] truncate">
                                        {branchLabel} · {item.category}
                                      </div>
                                      <div className="font-mono tabular-nums text-sm font-bold text-[#D4A537] shrink-0">
                                        {formatStorePrice(item.priceUsd, system.defaultCurrency)}
                                      </div>
                                    </div>
                                  </button>

                                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5">
                                    <div className="space-y-1.5">
                                      <div className="text-xs text-[#9AA6C8] truncate">
                                        {item.creator} · {item.country} · {item.versionOrYear}
                                      </div>
                                      <h4 className="font-display text-lg font-bold text-white leading-snug line-clamp-2">
                                        {item.title}
                                      </h4>
                                      <p className="text-xs sm:text-sm text-[#C7D0EA] leading-relaxed line-clamp-2">
                                        {item.summary}
                                      </p>
                                      <div className="flex items-center gap-1.5 pt-1">
                                        <a
                                          href={`/#produit/${encodeURIComponent(item.id)}`}
                                          onClick={(e) => {
                                            e.preventDefault();
                                            onNavigate('product-detail', { itemId: item.id });
                                          }}
                                          title={`Ouvrir ${item.title}`}
                                          aria-label={`Ouvrir ${item.title}`}
                                          className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#101633] border border-[#D4A537]/40 text-[#D4A537] hover:bg-[#D4A537] hover:text-[#070914] transition-colors"
                                        >
                                          <Link2 className="w-3.5 h-3.5" />
                                        </a>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            const ok = await copyTextSafely(
                                              `${liveOrigin}/#produit/${encodeURIComponent(item.id)}`
                                            );
                                            if (ok) {
                                              setCopiedItemId(item.id);
                                              window.setTimeout(() => setCopiedItemId(null), 2000);
                                            }
                                          }}
                                          title={`Copier le lien de ${item.title}`}
                                          aria-label={`Copier le lien de ${item.title}`}
                                          className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#101633] border border-white/15 text-white hover:border-[#D4A537] hover:text-[#D4A537] transition-colors cursor-pointer"
                                        >
                                          {copiedItemId === item.id ? (
                                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                                          ) : (
                                            <Copy className="w-3.5 h-3.5" />
                                          )}
                                        </button>
                                      </div>
                                    </div>

                                    <TableauActionsBar
                                      targetId={`item:${item.id}`}
                                      permalinkHash={`#produit/${encodeURIComponent(item.id)}`}
                                      title={item.title}
                                      externalUrl={findStoreItemExternalUrl(item)}
                                      externalLabel="Site / Accès"
                                      counts={reactionsMap[`item:${item.id}`]}
                                      userEmotions={userEmotionsMap[`item:${item.id}`]}
                                      onToggleEmotion={onToggleEmotion}
                                      showEmotions={system.featureFlags?.enableEmotions !== false}
                                      onOpenInternal={() =>
                                        onNavigate('product-detail', { itemId: item.id })
                                      }
                                      darkSurface
                                    />

                                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2.5">
                                      <button
                                        type="button"
                                        onClick={() => onNavigate('product-detail', { itemId: item.id })}
                                        className="flex-1 min-h-[40px] px-4 py-2 rounded-lg bg-[#1A254E] hover:bg-[#233268] border border-white/15 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                                      >
                                        Voir la fiche
                                      </button>
                                      {onAddToCart && (
                                        <button
                                          type="button"
                                          onClick={() => onAddToCart(item)}
                                          aria-label={`Ajouter ${item.title} au panier`}
                                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-[#D4A537]/60 hover:bg-[#D4A537] hover:text-[#070914] text-[#D4A537] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                        >
                                          <ShoppingBag className="w-3.5 h-3.5" />
                                          <span>Panier</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </article>
                              );
                            })}
                          </motion.div>
                        </AnimatePresence>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 3. STUDIO DOMAINES, APERÇU ORDINATEUR & TÉLÉPHONE + ORIENTATION 7 MODÈLES */}
      <section
        id="render-orientation"
        className="relative overflow-hidden border-b border-white/10 bg-[#080C1E]"
      >
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <ResilientImage
            src={heroBannerImg}
            alt=""
            fallbackTitle="Himara Render"
            className="w-full h-full object-cover opacity-25"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 20% 20%, rgba(28, 39, 88, 0.55) 0%, rgba(6, 9, 22, 0.90) 60%, rgba(6, 9, 22, 0.98) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Colonne gauche : Domaine + Actions + IA */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <p className="text-xs sm:text-sm font-medium text-[#D4A537]">{heroKicker}</p>
                <h2
                  className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white leading-[1.1]"
                  style={{ textWrap: 'balance' }}
                >
                  {heroTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#C7D0EA] leading-relaxed max-w-2xl">
                  {heroSubtitle}
                </p>
              </div>

              <div className="rounded-2xl bg-[#0B1024]/90 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-4">
                <form onSubmit={handleSearch} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="himara-domain-search"
                      className="text-xs sm:text-sm font-semibold text-white"
                    >
                      Saisissez le nom de votre projet ou de votre domaine
                    </label>
                    <span className="text-xs text-[#9AA6C8]">
                      Prévisualisation instantanée à droite
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#D4A537] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="himara-domain-search"
                        type="text"
                        value={domainInput}
                        onChange={(e) => setDomainInput(e.target.value)}
                        placeholder="Ex : atelier-kivu ou maison-lumiere.com"
                        className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#060916] text-white placeholder:text-[#7D88A8] border border-white/15 focus:outline-none focus:ring-2 focus:ring-[#D4A537] text-sm sm:text-base"
                      />
                    </div>
                    <button
                      type="submit"
                      className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Vérifier le domaine
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs text-[#9AA6C8] mr-1">Extensions :</span>
                    {activeExtensionsList.map((ext) => {
                      const active = selectedExt === ext.tld;
                      return (
                        <button
                          key={ext.tld}
                          type="button"
                          onClick={() => handleQuickExt(ext.tld)}
                          className={`min-h-[32px] px-2.5 rounded-md font-mono text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#D4A537] text-[#070914] font-bold'
                              : 'bg-[#121833] text-[#DCE3F5] border border-white/10 hover:border-[#D4A537]/60'
                          }`}
                        >
                          {ext.tld}
                        </button>
                      );
                    })}
                  </div>
                </form>

                {evaluation && (
                  <div
                    role="status"
                    className={`rounded-xl border p-4 text-xs sm:text-sm space-y-2 ${
                      evaluation.valid
                        ? 'bg-[#070B19] border-[#D4A537]/50 text-[#F4F6FC]'
                        : 'bg-[#211017] border-red-400/50 text-red-100'
                    }`}
                  >
                    {!evaluation.valid ? (
                      <p className="font-medium">{evaluation.errorMessage}</p>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-sm sm:text-base font-bold text-[#D4A537]">
                            {evaluation.normalized}
                          </span>
                          <span className="text-xs font-medium text-[#C7D0EA]">
                            Format conforme · Vérification Administrateur Phase 1
                          </span>
                        </div>
                        <p className="text-xs text-[#B8C2E0] leading-relaxed">
                          Engagement d&apos;honnêteté : aucune fausse disponibilité n&apos;est
                          affichée. L&apos;Administrateur contrôle la disponibilité réelle auprès du
                          registre avant confirmation et facturation.
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onNavigate('render-domains')}
                            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>Configurer sur Domaines</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onNavigate('render-sites')}
                            className="min-h-[40px] px-4 py-2 rounded-lg border border-white/20 hover:border-[#D4A537] text-white text-xs font-medium cursor-pointer"
                          >
                            Choisir le modèle du site
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('render-sites')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>Explorer les 7 modèles de sites</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('render-pricing')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#D4A537]/50 hover:bg-[#121833] text-[#D4A537] text-sm font-medium cursor-pointer transition-colors"
                  >
                    Tarifs &amp; Mode Phase 1
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('kiosque-branch')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl border border-white/20 hover:border-[#D4A537] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-[#D4A537]" />
                    <span>Himara Kiosque</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#D4A537]">
                    <Bot className="w-4 h-4" />
                    <span>IA haute performance :</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenKwitiAgent ? onOpenKwitiAgent('innovation') : onNavigate('help-center')
                    }
                    className="min-h-[34px] px-3 rounded-lg bg-[#0C1126] border border-white/15 hover:border-[#D4A537] text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#D4A537]" />
                    <span>Mr Kwiti Innovation</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenKwitiAgent ? onOpenKwitiAgent('support') : onNavigate('help-center')
                    }
                    className="min-h-[34px] px-3 rounded-lg bg-[#0C1126] border border-white/15 hover:border-[#D4A537] text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Headphones className="w-3.5 h-3.5 text-[#D4A537]" />
                    <span>Assistance · King / Wonder / Boss</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenKwitiAgent ? onOpenKwitiAgent('messagerie') : onNavigate('help-center')
                    }
                    className="min-h-[34px] px-3 rounded-lg bg-[#0C1126] border border-white/15 hover:border-[#D4A537] text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#D4A537]" />
                    <span>Messagerie directe Admin</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Colonne droite : Aperçu interactif Ordinateur & Téléphone */}
            <div className="lg:col-span-5 rounded-2xl bg-[#0B1024]/92 backdrop-blur-md border border-white/12 p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                <div>
                  <p className="text-xs font-medium text-[#D4A537]">Simulateur d&apos;identité</p>
                  <h3 className="font-display text-lg font-bold text-white">
                    Aperçu Ordinateur &amp; Téléphone
                  </h3>
                </div>

                <div className="inline-flex items-center p-1 rounded-lg bg-[#060916] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`min-h-[34px] px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      previewDevice === 'desktop'
                        ? 'bg-[#D4A537] text-[#070914] font-semibold'
                        : 'text-[#B8C2E0] hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Ordinateur</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    className={`min-h-[34px] px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      previewDevice === 'mobile'
                        ? 'bg-[#D4A537] text-[#070914] font-semibold'
                        : 'text-[#B8C2E0] hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Téléphone</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 flex items-center justify-center py-1">
                <div
                  className={`transition-all duration-200 border border-[#D4A537]/40 bg-[#060916] overflow-hidden ${
                    previewDevice === 'mobile'
                      ? 'w-[250px] rounded-[26px] p-3'
                      : 'w-full rounded-xl p-3.5'
                  }`}
                >
                  <div className="flex items-center gap-2 rounded-lg bg-[#0E142C] border border-white/10 px-3 py-1.5 mb-3">
                    <Lock className="w-3 h-3 text-[#D4A537] shrink-0" />
                    <span className="font-mono text-[11px] text-[#DCE3F5] truncate">
                      https://{liveDomainPreview}
                    </span>
                  </div>

                  <div className="rounded-lg bg-[#0C1126] border border-white/10 overflow-hidden">
                    <div className="relative h-28 overflow-hidden">
                      <ResilientImage
                        src={sitesStudioImg}
                        alt={`Aperçu ${activeTemplate.name}`}
                        fallbackTitle={activeTemplate.name}
                        className="w-full h-full object-cover opacity-75"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#060916] via-[#060916]/40 to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3">
                        <p className="text-[10px] font-medium text-[#D4A537]">
                          Modèle {activeTemplate.name} · {activeTemplate.audience}
                        </p>
                        <p className="font-display text-sm font-bold text-white truncate">
                          {liveBrandSlug.replace(/-/g, ' ').toUpperCase()}
                        </p>
                      </div>
                    </div>

                    <div className="p-3 space-y-2.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {activeTemplate.sections.slice(0, 4).map((sec) => (
                          <div
                            key={sec}
                            className="rounded-md bg-[#060916] border border-white/10 px-2 py-1.5 text-[11px] text-[#DCE3F5] truncate"
                          >
                            {sec}
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-white/10 space-y-1 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#9AA6C8]">Adresse directe :</span>
                          <span className="font-mono text-[#D4A537] truncate">
                            {liveSiteUrlPreview}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#9AA6C8]">Messagerie :</span>
                          <span className="font-mono text-[#C7D0EA] truncate">
                            {liveEmailPreview}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-[#9AA6C8] block">
                  Changer le modèle prévisualisé :
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {RENDER_SITE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectAdvisorGoal(tpl.id)}
                      className={`min-h-[32px] px-2.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                        tpl.id === activeTemplate.id
                          ? 'bg-[#D4A537] text-[#070914] font-semibold'
                          : 'bg-[#121833] text-[#DCE3F5] border border-white/10 hover:border-[#D4A537]/50'
                      }`}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Orientation sectorielle rapide */}
          <div className="rounded-2xl bg-[#0B1024]/85 border border-white/10 p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#D4A537]">
                <Compass className="w-4 h-4" />
                <span>Orientation intelligente</span>
              </div>
              <h3 className="font-display text-xl font-bold text-white">
                Configuration conseillée · {activeTemplate.name}
              </h3>
              <p className="text-xs sm:text-sm text-[#B8C2E0] leading-relaxed">
                {activeTemplate.description}
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#060916] border border-white/10 p-3.5 space-y-1">
                <span className="text-[11px] text-[#9AA6C8]">Domaine suggéré</span>
                <div className="font-mono text-xs sm:text-sm font-semibold text-[#D4A537] truncate">
                  {liveDomainPreview}
                </div>
              </div>
              <div className="rounded-xl bg-[#060916] border border-white/10 p-3.5 space-y-1">
                <span className="text-[11px] text-[#9AA6C8]">E-mail professionnel</span>
                <div className="font-mono text-xs sm:text-sm font-semibold text-[#C7D0EA] truncate">
                  {liveEmailPreview}
                </div>
              </div>
              <div className="rounded-xl bg-[#060916] border border-white/10 p-3.5 space-y-1">
                <span className="text-[11px] text-[#9AA6C8]">Publication incluse</span>
                <div className="font-mono text-xs sm:text-sm font-semibold text-white truncate">
                  {liveSiteUrlPreview}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. FORMULES PROMOTIONNELLES (ZÉRO FAUX PRIX) */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-[#D4A537]">Offres structurées</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Trois niveaux d&apos;accompagnement pour lancer votre activité
            </h2>
          </div>
          <span className="text-xs text-[#9AA6C8] max-w-md">{pricingPolicyNote}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {PROMO_BUNDLES.map((bundle) => (
            <article
              key={bundle.id}
              className={`rounded-2xl p-6 flex flex-col justify-between gap-6 border ${
                bundle.highlight
                  ? 'bg-[#0E142D] border-[#D4A537]/65'
                  : 'bg-[#0B1024] border-white/10'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[#D4A537]">{bundle.index}. Formule</span>
                  {bundle.highlight && (
                    <span className="text-xs font-semibold text-[#D4A537]">
                      Recommandé · Tout-en-un
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <h3 className="font-display text-2xl font-bold text-white">{bundle.name}</h3>
                  <p className="text-xs sm:text-sm text-[#B8C2E0]">{bundle.tagline}</p>
                </div>

                <div className="py-2.5 border-y border-white/10 text-xs text-[#C7D0EA]">
                  Tarif officiel : défini et validé par l&apos;Administrateur selon votre domaine et votre demande.
                </div>

                <ul className="space-y-2.5 text-xs sm:text-sm text-[#E7ECF9]">
                  {bundle.includes.map((inc) => (
                    <li key={inc} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#D4A537] shrink-0 mt-0.5" />
                      <span>{inc}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(bundle.ctaRoute)}
                className={`w-full min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  bundle.highlight
                    ? 'bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914]'
                    : 'bg-[#121833] hover:bg-[#1B254D] text-white border border-white/15'
                }`}
              >
                <span>{bundle.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* 5. CINQ PILIERS TECHNIQUES (BENTO ASYMÉTRIQUE) */}
      <section className="border-t border-white/10 bg-[#070A18]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-medium text-[#D4A537]">Architecture complète</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Explorez chaque service en détail
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('help-center')}
              className="min-h-[40px] px-4 rounded-lg border border-white/20 hover:border-[#D4A537] text-xs sm:text-sm font-medium text-white self-start md:self-auto cursor-pointer"
            >
              Ouvrir le Centre d&apos;aide
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {RENDER_SERVICES.map((service, idx) => {
              const Icon = getServiceIcon(service.id);
              const isFeaturedWide = idx === 0 || idx === 2;
              return (
                <article
                  key={service.id}
                  className={`rounded-2xl bg-[#0B1024] border border-white/10 hover:border-[#D4A537]/50 transition-colors p-6 flex flex-col justify-between gap-6 ${
                    isFeaturedWide ? 'lg:col-span-2' : ''
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs text-[#D4A537]">
                        {service.indexLabel}. {service.menuLabel}
                      </span>
                      <Icon className="w-5 h-5 text-[#9AA6C8]" />
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-display text-xl font-bold text-white">
                        {service.title}
                      </h3>
                      <p className="text-sm text-[#B8C2E0] leading-relaxed">{service.summary}</p>
                    </div>

                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#C7D0EA]">
                      {service.deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="text-[#D4A537]" aria-hidden="true">
                            ·
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#9AA6C8]">{service.phaseNote}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate(service.route)}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-[#121833] hover:bg-[#D4A537] text-[#D4A537] hover:text-[#070914] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <span>Page {service.menuLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. INFRASTRUCTURE UNIFIÉE, SÉCURITÉ & CONSOLE SOUVERAINE */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="rounded-2xl bg-[#0B1024] border border-[#D4A537]/40 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-4 overflow-hidden rounded-xl border border-white/10 aspect-[4/3]">
            <ResilientImage
              src={securityVaultImg}
              alt="Isolation et protection SSL Himara Render"
              fallbackTitle="Sécurité"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-medium text-[#D4A537]">
              Infrastructure unifiée · Himara Render &amp; ses 4 branches
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
              Sécurité SSL, isolation Firebase et gouvernance souveraine
            </h3>
            <p className="text-sm text-[#B8C2E0] leading-relaxed">
              Votre espace client isolé sous Firebase Auth &amp; Firestore cohabite sur une seule
              architecture robuste avec les quatre branches rattachées directement à Himara Render
              (App&apos;s, Kiosque, Événement, Emplois), le tableau rotatif Mweputite « VVIP Promax »
              et le contrôle manuel absolu de l&apos;Administrateur (double authentification 2FA,
              reçus QR, audit SHA-256 et sauvegardes chiffrées).
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('render-security')}
                className="min-h-[42px] px-4 rounded-lg bg-[#162044] hover:bg-[#1E2C5E] border border-white/15 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Consulter la page Sécurité
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="min-h-[42px] px-4 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Ouvrir le Compte Administrateur</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('status')}
                className="min-h-[42px] px-4 rounded-lg border border-white/20 hover:border-[#D4A537] text-white text-xs sm:text-sm font-medium cursor-pointer"
              >
                État réel du serveur (/status)
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
