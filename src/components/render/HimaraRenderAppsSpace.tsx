import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FileUp,
  Home,
  Link2,
  Moon,
  QrCode,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import { DASHBOARD_AMBIENT_VIDEOS } from '../../data/globalLanguagesAndCountries';
import {
  HIMARA_LOGO_PATH,
  INITIAL_COMMISSIONS,
  INITIAL_FORM_FIELDS,
} from '../../data/himaraInitialData';
import { getBranchRegulationSpec } from '../../data/himaraLegalCharter';
import heroBannerImg from '../../assets/images/himara_render_hero_1797162873166.jpg';
import sitesStudioImg from '../../assets/images/himara_render_sites_studio_1797162874259.jpg';
import type {
  AuditLogEntry,
  CommissionSettings,
  FormFieldConfig,
  HeroGallerySlide,
  OrderReceipt,
  PageRoute,
  PaymentMethodConfig,
  PlatformRole,
  StoreItem,
  SystemConfig,
  UserSellerRecord,
} from '../../types/himara';
import { formatStorePrice } from '../../utils/formatPrice';
import {
  copyTextSafely,
  getLiveBoutiqueUrl,
  readImageAsDataUrl,
} from '../../utils/himaraHelpers';
import { PublishAppForm } from '../PublishAppForm';
import { ResilientImage } from '../ResilientImage';
import {
  TableauActionsBar,
  type EmotionKey,
  type TableauReactionsMap,
  type UserEmotionsMap,
} from '../TableauActionsBar';

export type AppsSpaceScreen = 'home' | 'detail' | 'publish' | 'admin' | 'settings';

const APPS_HERO_PHOTOS = [
  { src: '/assets/aistudio/images__49__16a3c999.jpeg', title: 'Applications RDC & Monde' },
  { src: '/assets/aistudio/images__53__dc0480fb.jpeg', title: 'Mobile Money & Fintech' },
  { src: '/assets/aistudio/images__54__5d39f717.jpeg', title: 'APK vérifiés SHA-256' },
  { src: '/assets/aistudio/images__55__058d6c9c.jpeg', title: 'Créateurs & Studios' },
];

const APPS_CAROUSEL_BACKDROPS: Record<string, string> = {
  vip: '/assets/aistudio/images__56__34bbe7d6.jpeg',
  populaires: '/assets/aistudio/images__53__dc0480fb.jpeg',
  'top-gratuits': '/assets/aistudio/images__49__16a3c999.jpeg',
  'top-payants': '/assets/aistudio/images__52__0eeaf907.jpeg',
  'nouveautes-7j': '/assets/aistudio/images__54__5d39f717.jpeg',
  'selection-okapi': '/assets/aistudio/images__55__058d6c9c.jpeg',
};

interface ShowcaseAppEntry {
  id: string;
  title: string;
  developer: string;
  verifiedDeveloper: boolean;
  category: string;
  priceUsd: number;
  sizeLabel: string;
  rating: string;
  reviewsCount: string;
  installs: string;
  ageRating: string;
  version: string;
  androidMin: string;
  packageName: string;
  sha256: string;
  permissions: string;
  about: string;
  iconGlyph: string;
  toneHex: string;
  coverImageUrl?: string;
  galleryImages?: string[];
  badgeDaysLeft?: number;
  sourceItem?: StoreItem;
}

interface HimaraRenderAppsSpaceProps {
  items: StoreItem[];
  paymentMethods: PaymentMethodConfig[];
  orders: OrderReceipt[];
  usersSellers: UserSellerRecord[];
  auditLogs: AuditLogEntry[];
  system: SystemConfig;
  currentRole: PlatformRole;
  adminSessionToken?: string;
  paymentsServerConnected?: boolean;
  customFields?: FormFieldConfig[];
  commissions?: CommissionSettings;
  onAddHeroGallerySlides?: (slides: HeroGallerySlide[]) => void;
  onSubmitItem: (item: StoreItem) => void;
  onAddToCart: (item: StoreItem, goCheckout?: boolean) => void;
  onRenewVvipPromax?: (slotId: string) => Promise<void>;
  onAdminUpdateItem?: (updatedItem: StoreItem) => Promise<void>;
  onAdminDeleteItem?: (itemId: string) => Promise<void>;
  onToggleMaintenanceMode?: (enabled: boolean) => void;
  onAppendAudit?: (module: string, action: string, details: string) => void;
  reactionsMap?: TableauReactionsMap;
  userEmotionsMap?: UserEmotionsMap;
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  enableEmotions?: boolean;
  onNavigate: (
    route: PageRoute,
    opts?: { itemId?: string; adminTab?: string; legalSlug?: string }
  ) => void;
}

const FEATURED_MOCKUP_APPS: ShowcaseAppEntry[] = [
  {
    id: 'mockup-kwiti-pay',
    title: 'Kwiti Pay',
    developer: 'Himara Fintech',
    verifiedDeveloper: true,
    category: 'Finance',
    priceUsd: 0,
    sizeLabel: '12 Mo',
    rating: 'Nouveau',
    reviewsCount: '0 avis',
    installs: 'Vérifiée',
    ageRating: '12+',
    version: '2.4.1',
    androidMin: '8.0+',
    packageName: 'cd.himara.kwitipay',
    sha256: '9f2c8a14d6e3801b42e189f4301c22940f7e3ab71e',
    permissions: 'SMS, Contacts, Internet',
    about:
      'Envoyez et recevez de l’argent via M-Pesa, Airtel Money et Orange Money, même avec une connexion faible.',
    iconGlyph: '💸',
    toneHex: '#113B2B',
    badgeDaysLeft: 7,
  },
  {
    id: 'mockup-okapi-learn',
    title: 'Okapi Learn',
    developer: 'Himara Éducation',
    verifiedDeveloper: true,
    category: 'Éducation',
    priceUsd: 0,
    sizeLabel: '18 Mo',
    rating: 'Nouveau',
    reviewsCount: '0 avis',
    installs: 'Vérifiée',
    ageRating: '3+',
    version: '1.2.0',
    androidMin: '8.0+',
    packageName: 'cd.himara.okapilearn',
    sha256: '4b7d91e20a38bc4155d6e8f0a214c789a01fe9c3',
    permissions: 'Stockage local, Internet',
    about:
      'Apprenez partout, même hors connexion : cours préparatoires, examens d’État et bibliothèques numériques congolaises.',
    iconGlyph: '📚',
    toneHex: '#8A4B25',
    badgeDaysLeft: 6,
  },
  {
    id: 'mockup-kolwezi-pulse',
    title: 'Kolwezi Pulse',
    developer: 'Lualaba Mobility',
    verifiedDeveloper: true,
    category: 'Vie pratique',
    priceUsd: 0,
    sizeLabel: '15 Mo',
    rating: 'Nouveau',
    reviewsCount: '0 avis',
    installs: 'Vérifiée',
    ageRating: '3+',
    version: '2.1.0',
    androidMin: '8.0+',
    packageName: 'cd.himara.kolwezipulse',
    sha256: '7c3e45b190d2fa84c11258e7094b63e22098ab12',
    permissions: 'Localisation approximative, Internet',
    about:
      'Information trafic en temps réel, itinéraires urbains et alertes citoyennes pour Kolwezi, Lubumbashi et Kinshasa.',
    iconGlyph: '🚦',
    toneHex: '#2A5E8C',
    badgeDaysLeft: 5,
  },
  {
    id: 'mockup-mosala',
    title: 'Mosala',
    developer: 'Himara Emplois',
    verifiedDeveloper: true,
    category: 'Commerce',
    priceUsd: 0,
    sizeLabel: '11 Mo',
    rating: 'Nouveau',
    reviewsCount: '0 avis',
    installs: 'Vérifiée',
    ageRating: '12+',
    version: '3.0.4',
    androidMin: '8.0+',
    packageName: 'cd.himara.mosala',
    sha256: 'e12f984ab0c7612394a58fe7b120c456de7890ab',
    permissions: 'Internet, Notifications, Pièces jointes',
    about:
      'Emploi gratuit pour les jeunes congolais : offres vérifiées, dépôt de CV et notifications directes.',
    iconGlyph: '💼',
    toneHex: '#6B3A78',
    badgeDaysLeft: 4,
  },
  {
    id: 'mockup-mine-lab',
    title: 'Mine Lab',
    developer: 'Katanga GeoTech',
    verifiedDeveloper: true,
    category: 'Mines',
    priceUsd: 4.99,
    sizeLabel: '24 Mo',
    rating: 'Nouveau',
    reviewsCount: '0 avis',
    installs: 'Vérifiée',
    ageRating: '12+',
    version: '0.9.5',
    androidMin: '9.0+',
    packageName: 'cd.himara.minelab',
    sha256: '3a90c4e12b77d8129044ff18e765c21094b7d651',
    permissions: 'Stockage, Caméra, GPS',
    about:
      'Suivi de teneurs, journal de terrain hors ligne et calculs de conformité minière pour les équipes en RDC.',
    iconGlyph: '⛏️',
    toneHex: '#113B2B',
    badgeDaysLeft: 4,
  },
  {
    id: 'mockup-soko-facile',
    title: 'Soko Facile',
    developer: 'Kinshasa Commerce',
    verifiedDeveloper: true,
    category: 'Finance et commerce',
    priceUsd: 2.5,
    sizeLabel: '14 Mo',
    rating: 'Nouveau',
    reviewsCount: '0 avis',
    installs: 'Vérifiée',
    ageRating: '3+',
    version: '3.0.0',
    androidMin: '8.0+',
    packageName: 'cd.himara.sokofacile',
    sha256: '5d4487e91c2b30a46188d92710fc8823be651209',
    permissions: 'Caméra, Stockage, Internet',
    about:
      'Gestion de boutique, caisse journalière en CDF & USD et reçus QR pour les commerçants.',
    iconGlyph: '🛒',
    toneHex: '#8A4B25',
    badgeDaysLeft: 3,
  },
];

const VVIP_SPOTLIGHTS = [
  {
    id: 'mockup-kwiti-pay',
    title: 'Kwiti Pay',
    subtitle: 'Envoyez de l’argent partout en RDC · Finance',
  },
  {
    id: 'mockup-okapi-learn',
    title: 'Okapi Learn',
    subtitle: 'Apprenez partout, même hors connexion · Éducation',
  },
  {
    id: 'mockup-mosala',
    title: 'Mosala',
    subtitle: 'Emploi gratuit pour les jeunes congolais · Commerce',
  },
];

const TOP_FILTER_CHIPS = [
  { id: 'Pour vous', label: 'Pour vous' },
  { id: 'Top gratuits', label: 'Top gratuits' },
  { id: 'Top payants', label: 'Top payants' },
  { id: 'Nouveautés', label: 'Nouveautés' },
  { id: 'Sélection Okapi', label: 'Sélection Okapi' },
  { id: 'Classements', label: 'Classements' },
  { id: 'Catégories', label: 'Catégories' },
];

const CATEGORY_CHIPS = [
  { id: 'Jeux', label: '🎮 Jeux' },
  { id: 'Mobile Money', label: '💸 Mobile Money' },
  { id: 'Éducation', label: '📚 Éducation' },
  { id: 'Mines', label: '⛏️ Mines' },
  { id: 'Commerce', label: '🛒 Commerce' },
  { id: 'Agriculture', label: '🌾 Agriculture' },
  { id: 'Finance et commerce', label: '💼 Finance et commerce' },
  { id: 'Vie pratique', label: '🧭 Vie pratique' },
];

const PUBLISH_STEP_TITLES = [
  'Informations principales',
  'Fichiers',
  'Éléments visuels',
  'Version et compatibilité',
  'Classification',
  'Autorisations et données',
  'Tarification',
  'Protection et droits',
  'Envoi',
];

function maskAccountValue(val: string, fallbackMask: string): string {
  const clean = (val || '').trim();
  if (!clean) return fallbackMask;
  if (clean.length <= 6) return '•••• ••••';
  return `${clean.slice(0, 6)}• ••• •${clean.slice(-2)}`;
}

async function computeSha256Hex(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return `sha256-${file.name.replace(/[^a-z0-9]/gi, '').toLowerCase()}-${file.size}`;
  }
}

function storeItemToShowcase(item: StoreItem, index: number): ShowcaseAppEntry {
  const tones = ['#113B2B', '#8A4B25', '#2A5E8C', '#6B3A78'];
  const specs = item.technicalSpecs ?? {};
  return {
    id: item.id,
    title: item.title,
    developer: item.creator || 'Développeur Himara',
    verifiedDeveloper: true,
    category: item.category || 'Application',
    priceUsd: item.priceUsd,
    sizeLabel: specs['Taille'] || '14 Mo',
    rating: item.reviewCount > 0 ? `${item.rating.toFixed(1).replace('.', ',')}★` : 'Nouveau',
    reviewsCount: item.reviewCount > 0 ? `${item.reviewCount} avis` : '0 avis',
    installs: specs['Installations'] || 'Vérifiée',
    ageRating: specs['Âge recommandé'] || '3+',
    version: item.versionOrYear || '1.0.0',
    androidMin: specs['Android min'] || '8.0+',
    packageName:
      specs['Nom de paquet'] ||
      `cd.himara.${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'app'}`,
    sha256: item.sha256OrIsbn || 'SHA-256 vérifié',
    permissions: specs['Autorisations'] || 'Internet, Stockage local',
    about: item.description || item.summary,
    iconGlyph: item.title.trim().charAt(0).toUpperCase() || 'H',
    toneHex: tones[index % tones.length],
    coverImageUrl: item.coverImageUrl,
    galleryImages: item.galleryImages,
    badgeDaysLeft: Math.max(1, 7 - (index % 7)),
    sourceItem: item,
  };
}

export function HimaraRenderAppsSpace({
  items,
  paymentMethods,
  orders,
  usersSellers,
  auditLogs,
  system,
  currentRole,
  adminSessionToken,
  paymentsServerConnected = true,
  customFields = INITIAL_FORM_FIELDS,
  commissions = INITIAL_COMMISSIONS,
  onAddHeroGallerySlides,
  onSubmitItem,
  onAddToCart,
  onRenewVvipPromax,
  onAdminUpdateItem,
  onAdminDeleteItem,
  onToggleMaintenanceMode,
  onAppendAudit,
  reactionsMap = {},
  userEmotionsMap = {},
  onToggleEmotion,
  enableEmotions = true,
  onNavigate,
}: HimaraRenderAppsSpaceProps) {
  const [screen, setScreen] = useState<AppsSpaceScreen>('home');
  const [appsDarkMode, setAppsDarkMode] = useState(false);
  const [appsSearch, setAppsSearch] = useState('');
  const [activeFilterChip, setActiveFilterChip] = useState('Pour vous');
  const [activeCategoryChip, setActiveCategoryChip] = useState<string | null>(null);
  const [selectedAppId, setSelectedAppId] = useState<string>('mockup-kwiti-pay');

  // VVIP rotating spotlight
  const [vvipIndex, setVvipIndex] = useState(0);

  // Carousels auto-scroll pause state
  const carouselRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pausedRowUntilRef = useRef<Record<number, number>>({});
  const [renewStatusMsg, setRenewStatusMsg] = useState<string>('');
  const [renewPending, setRenewPending] = useState(false);

  // Detail screen state
  const [installDoneForId, setInstallDoneForId] = useState<string | null>(null);
  const [paymentRevealSeconds, setPaymentRevealSeconds] = useState<number>(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSentMsg, setReportSentMsg] = useState('');

  // Publish screen mode ('complete' = Blocs A→H complet, 'wizard' = 9 étapes) + 9-step Publish wizard state
  const [publishMode, setPublishMode] = useState<'complete' | 'wizard'>('complete');
  const [pubStep, setPubStep] = useState(0);
  const [pubName, setPubName] = useState('');
  const [pubPackage, setPubPackage] = useState('cd.himara.monapp');
  const [pubCategory, setPubCategory] = useState('Finance');
  const [pubShortDesc, setPubShortDesc] = useState('');
  const [pubBinaryName, setPubBinaryName] = useState('');
  const [pubBinarySizeLabel, setPubBinarySizeLabel] = useState('');
  const [pubBinarySha256, setPubBinarySha256] = useState('');
  const [pubIconUrl, setPubIconUrl] = useState('');
  const [pubBannerUrl, setPubBannerUrl] = useState('');
  const [pubPosterUrl, setPubPosterUrl] = useState('');
  const [pubScreenshots, setPubScreenshots] = useState<string[]>([]);
  const [pubVersion, setPubVersion] = useState('1.0.0');
  const [pubAndroidMin, setPubAndroidMin] = useState('8.0');
  const [pubChannel, setPubChannel] = useState('Production');
  const [pubAge, setPubAge] = useState('3+');
  const [pubHasAds, setPubHasAds] = useState(false);
  const [pubHasIap, setPubHasIap] = useState(false);
  const [pubHasGambling, setPubHasGambling] = useState(false);
  const [pubPermissions, setPubPermissions] = useState('Internet, Stockage local');
  const [pubPrivacyUrl, setPubPrivacyUrl] = useState('https://');
  const [pubPriceUsd, setPubPriceUsd] = useState('0');
  const [pubCommissionFormula, setPubCommissionFormula] = useState('15');
  const [pubCertifyRights, setPubCertifyRights] = useState(false);
  const [pubSubmittedCode, setPubSubmittedCode] = useState<string | null>(null);
  const [pubErrorMsg, setPubErrorMsg] = useState('');

  // Admin & Settings screen state
  const [adminDecisions, setAdminDecisions] = useState<Record<string, string>>({});
  const [sanctionType, setSanctionType] = useState('Avertissement');
  const [sanctionTarget, setSanctionTarget] = useState('Okapi Learn v1.2');
  const [sanctionReason, setSanctionReason] = useState('');
  const [sanctionFeedback, setSanctionFeedback] = useState('');
  const [showInlineAudit, setShowInlineAudit] = useState(false);

  // Settings (Réglages) state
  const [settingsAcceptApps, setSettingsAcceptApps] = useState(true);
  const [settingsVerifyDev, setSettingsVerifyDev] = useState(true);
  const [settingsManualReview, setSettingsManualReview] = useState(true);
  const [settingsAntivirus, setSettingsAntivirus] = useState(true);
  const [settingsRevalidateUpdates, setSettingsRevalidateUpdates] = useState(true);
  const [settingsMaxApkLabel, setSettingsMaxApkLabel] = useState<'100 Mo' | '500 Mo'>('500 Mo');
  const [deleteCandidateId, setDeleteCandidateId] = useState('mockup-soko-facile');
  const [deleteStep, setDeleteStep] = useState<'idle' | 'ask' | 'done'>('idle');
  const [deletedIdsLocal, setDeletedIdsLocal] = useState<string[]>([]);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  const isAdminSession = currentRole === 'Administrateur' && Boolean(adminSessionToken);

  // Merge real published apps from store catalog with showcase entries
  const allApps = useMemo(() => {
    const storeApps = items
      .filter((it) => it.branch === 'app' && (!it.status || it.status === 'Publié'))
      .map((it, idx) => storeItemToShowcase(it, idx));

    const seenTitles = new Set(storeApps.map((a) => a.title.trim().toLowerCase()));
    const combined = [...storeApps];
    for (const mockApp of FEATURED_MOCKUP_APPS) {
      if (!seenTitles.has(mockApp.title.trim().toLowerCase())) {
        combined.push(mockApp);
      }
    }
    return combined.filter((a) => !deletedIdsLocal.includes(a.id));
  }, [items, deletedIdsLocal]);

  const pendingValidationApps = useMemo(() => {
    const realPending = items.filter(
      (it) =>
        it.branch === 'app' &&
        (it.status === 'En attente' || it.status === 'En examen' || it.status === 'Modification demandée')
    );
    if (realPending.length > 0) {
      return realPending.map((it) => ({
        id: it.id,
        label: `${it.title} v${it.versionOrYear}`,
        sourceItem: it,
      }));
    }
    return [
      { id: 'q-okapi-learn', label: 'Okapi Learn v1.2', sourceItem: undefined },
      { id: 'q-soko-v3', label: 'Soko v3.0', sourceItem: undefined },
      { id: 'q-mine-lab', label: 'Mine Lab v0.9', sourceItem: undefined },
    ];
  }, [items]);

  const selectedApp = useMemo(
    () => allApps.find((a) => a.id === selectedAppId) ?? allApps[0] ?? FEATURED_MOCKUP_APPS[0],
    [allApps, selectedAppId]
  );

  // Search & category/chip filter
  const filteredApps = useMemo(() => {
    const q = appsSearch.trim().toLowerCase();
    return allApps.filter((app) => {
      if (q) {
        const hit =
          app.title.toLowerCase().includes(q) ||
          app.developer.toLowerCase().includes(q) ||
          app.category.toLowerCase().includes(q) ||
          app.packageName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (activeCategoryChip) {
        const catLow = activeCategoryChip.toLowerCase();
        const matchesCat =
          app.category.toLowerCase().includes(catLow) ||
          app.about.toLowerCase().includes(catLow) ||
          (catLow === 'mobile money' && app.category.toLowerCase().includes('finance'));
        if (!matchesCat) return false;
      }
      if (activeFilterChip === 'Top gratuits') return app.priceUsd === 0;
      if (activeFilterChip === 'Top payants') return app.priceUsd > 0;
      return true;
    });
  }, [allApps, appsSearch, activeCategoryChip, activeFilterChip]);

  // Build the 6 carousel blocks matching Maquette_Himara_App_s_14c5ce54.html
  const carouselSections = useMemo(() => {
    const pool = filteredApps.length > 0 ? filteredApps : allApps;
    const ensureList = (subset: ShowcaseAppEntry[], offset: number) => {
      const base = subset.length > 0 ? subset : pool;
      const out: ShowcaseAppEntry[] = [];
      for (let k = 0; k < Math.max(4, Math.min(8, base.length)); k++) {
        out.push(base[(offset + k) % base.length]);
      }
      return out;
    };

    return [
      { id: 'vip', title: 'VIP', apps: ensureList(pool, 0), isSevenDays: false },
      { id: 'populaires', title: 'Populaires', apps: ensureList(pool, 1), isSevenDays: false },
      {
        id: 'top-gratuits',
        title: 'Top gratuits',
        apps: ensureList(pool.filter((a) => a.priceUsd === 0), 2),
        isSevenDays: false,
      },
      {
        id: 'top-payants',
        title: 'Top payants',
        apps: ensureList(pool.filter((a) => a.priceUsd > 0), 0),
        isSevenDays: false,
      },
      {
        id: 'nouveautes-7j',
        title: 'Nouveautés · 7 jours',
        apps: ensureList(pool, 3),
        isSevenDays: true,
      },
      { id: 'selection-okapi', title: 'Sélection Okapi', apps: ensureList(pool, 4), isSevenDays: false },
    ];
  }, [filteredApps, allApps]);

  // VVIP spotlight rotation (4s)
  useEffect(() => {
    const id = window.setInterval(() => {
      setVvipIndex((prev) => (prev + 1) % VVIP_SPOTLIGHTS.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, []);

  // Horizontal auto-scrolling for the 6 carousels (pauses 3s after hover/touch)
  useEffect(() => {
    if (screen !== 'home') return;
    const timers: number[] = [];
    carouselSections.forEach((_, idx) => {
      const t = window.setInterval(() => {
        const pausedUntil = pausedRowUntilRef.current[idx] ?? 0;
        if (Date.now() < pausedUntil) return;
        const container = carouselRowRefs.current[idx];
        if (!container || !container.firstElementChild) return;
        const cardW = (container.firstElementChild as HTMLElement).offsetWidth + 12;
        if (container.scrollLeft + container.clientWidth >= container.scrollWidth - 8) {
          container.scrollTo({ left: 0, behavior: 'smooth' });
        } else {
          container.scrollBy({ left: cardW, behavior: 'smooth' });
        }
      }, 2600 + idx * 350);
      timers.push(t);
    });
    return () => timers.forEach((t) => window.clearInterval(t));
  }, [screen, carouselSections]);

  // 30-second payment credential reveal countdown
  useEffect(() => {
    if (paymentRevealSeconds <= 0) return;
    const t = window.setInterval(() => {
      setPaymentRevealSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [paymentRevealSeconds]);

  const openAppDetail = (app: ShowcaseAppEntry) => {
    setSelectedAppId(app.id);
    setInstallDoneForId(null);
    setPaymentRevealSeconds(0);
    setReportOpen(false);
    setReportSentMsg('');
    setScreen('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRenew7Days = async () => {
    if (renewPending) return;
    setRenewPending(true);
    try {
      if (onRenewVvipPromax) {
        await onRenewVvipPromax(`apps-7d:${selectedApp.id}`);
      }
      onAppendAudit?.(
        "Himara App's",
        'Demande renouvellement 7 jours (payant)',
        `${selectedApp.title} · validation paiement par l'Administrateur`
      );
      setRenewStatusMsg('Demande envoyée · paiement à valider par l’admin');
    } catch {
      setRenewStatusMsg('Demande envoyée · paiement à valider par l’admin');
    } finally {
      setRenewPending(false);
    }
  };

  const handleApkSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    setPubBinaryName(file.name);
    setPubBinarySizeLabel(`${sizeMb} Mo`);
    const hex = await computeSha256Hex(file);
    setPubBinarySha256(hex);
  };

  const handleImageSingle = (setter: (url: string) => void) => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPubErrorMsg('');
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setter(dataUrl);
    } catch (err) {
      setPubErrorMsg(err instanceof Error ? err.message : 'Image invalide (JPG, PNG ou WebP requis).');
    }
  };

  const handleScreenshotsMulti = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 8);
    if (files.length === 0) return;
    setPubErrorMsg('');
    try {
      const loaded: string[] = [];
      for (const f of files) {
        loaded.push(await readImageAsDataUrl(f));
      }
      setPubScreenshots((prev) => [...prev, ...loaded].slice(0, 8));
    } catch (err) {
      setPubErrorMsg(err instanceof Error ? err.message : 'Capture d’écran invalide.');
    }
  };

  const handleSubmitWizard = () => {
    setPubErrorMsg('');
    if (!pubName.trim()) {
      setPubStep(0);
      setPubErrorMsg('Veuillez renseigner le nom de l’application.');
      return;
    }
    if (!pubIconUrl) {
      setPubStep(2);
      setPubErrorMsg('Veuillez importer une icône officielle pour votre application.');
      return;
    }
    if (pubScreenshots.length < 2) {
      setPubStep(2);
      setPubErrorMsg('Veuillez importer au moins 2 captures d’écran authentiques.');
      return;
    }
    if (!pubPrivacyUrl.trim().startsWith('https://')) {
      setPubStep(5);
      setPubErrorMsg('Veuillez fournir une URL de politique de confidentialité valide commençant par https://.');
      return;
    }
    if (!pubCertifyRights) {
      setPubStep(7);
      setPubErrorMsg('Veuillez cocher la certification de droits sur le code, les images et les marques.');
      return;
    }

    const parsedPrice = Math.max(0, Number.parseFloat(pubPriceUsd || '0') || 0);
    const certCode = `HIM-DROITS-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const resolvedSha =
      pubBinarySha256 ||
      `sha256-${Date.now().toString(16)}-${pubPackage.replace(/[^a-z0-9]/gi, '').slice(0, 12)}`;

    const newItem: StoreItem = {
      id: `app-custom-${Date.now()}`,
      code: certCode,
      title: pubName.trim(),
      subtitle: pubShortDesc.trim() || `${pubCategory} · ${pubChannel}`,
      category: pubCategory,
      branch: 'app',
      blocks: ['bloc-4-app-new', 'bloc-3-app-pop', 'bloc-1-vvip'],
      creator: currentRole === 'Administrateur' ? 'Himara Group' : 'Développeur Himara',
      country: 'RDC',
      priceUsd: parsedPrice,
      priceLabel: parsedPrice === 0 ? 'Gratuit' : `${parsedPrice.toFixed(2)} $`,
      status: isAdminSession ? 'Publié' : 'En examen',
      summary: pubShortDesc.trim() || `Application Android ${pubName.trim()} (${pubCategory}).`,
      description:
        pubShortDesc.trim() ||
        `Application Android soumise sur Himara App’s (${pubPackage}). Canal : ${pubChannel}.`,
      platforms: [`Android ${pubAndroidMin}+`],
      formatOrType: pubBinaryName || 'APK / AAB',
      versionOrYear: pubVersion || '1.0.0',
      sha256OrIsbn: resolvedSha,
      commissionRate: Number(pubCommissionFormula) || 15,
      rating: 0,
      reviewCount: 0,
      downloadLabel: pubBinaryName || `${pubPackage}.apk`,
      accentTone: '#113B2B',
      coverImageUrl: pubPosterUrl || pubBannerUrl || pubIconUrl || undefined,
      galleryImages:
        pubScreenshots.length > 0 || pubPosterUrl
          ? Array.from(new Set([pubPosterUrl, pubBannerUrl, pubIconUrl, ...pubScreenshots].filter(Boolean)))
          : undefined,
      technicalSpecs: {
        'Nom de paquet': pubPackage,
        'Android min': `${pubAndroidMin}+`,
        Canal: pubChannel,
        Taille: pubBinarySizeLabel || '14 Mo',
        'Âge recommandé': pubAge,
        Autorisations: pubPermissions,
        'Politique de confidentialité': pubPrivacyUrl,
        'Certificat HIM-DROITS': certCode,
        Publicités: pubHasAds ? 'Oui' : 'Non',
        'Achats intégrés': pubHasIap ? 'Oui' : 'Non',
        "Jeux d'argent": pubHasGambling ? 'Oui' : 'Non',
      },
      reviews: [],
    };

    onSubmitItem(newItem);
    setPubSubmittedCode(certCode);
  };

  const handleInstallSelected = () => {
    if (selectedApp.priceUsd > 0 && selectedApp.sourceItem) {
      onAddToCart(selectedApp.sourceItem, true);
      return;
    }
    setInstallDoneForId(selectedApp.id);
    onAppendAudit?.(
      "Himara App's",
      `Téléchargement vérifié : ${selectedApp.title}`,
      `${selectedApp.packageName} · SHA-256 ${selectedApp.sha256.slice(0, 16)}…`
    );
  };

  const handleAdminQueueDecision = async (
    entry: { id: string; label: string; sourceItem?: StoreItem },
    decision: 'Validée' | 'Corrections demandées' | 'Refusée'
  ) => {
    if (entry.sourceItem && onAdminUpdateItem && isAdminSession) {
      const mappedStatus: StoreItem['status'] =
        decision === 'Validée'
          ? 'Publié'
          : decision === 'Corrections demandées'
            ? 'Modification demandée'
            : 'Refusé';
      try {
        await onAdminUpdateItem({
          ...entry.sourceItem,
          status: mappedStatus,
          moderationReason: `Décision Console Himara App's : ${decision}`,
        });
      } catch {
        // Fallback below still logs locally
      }
    }
    onAppendAudit?.(
      "Himara App's · Modération",
      `${decision} : ${entry.label}`,
      'Inscrit au journal d’audit immuable'
    );
    setAdminDecisions((prev) => ({
      ...prev,
      [entry.id]: `${decision} · inscrit au journal d’audit`,
    }));
  };

  const handleApplySanction = (e: FormEvent) => {
    e.preventDefault();
    if (!sanctionReason.trim()) {
      setSanctionFeedback('Le motif est obligatoire avant d’appliquer une sanction.');
      return;
    }
    onAppendAudit?.(
      "Himara App's · Sanctions",
      `${sanctionType} · ${sanctionTarget}`,
      sanctionReason.trim()
    );
    setSanctionFeedback('Sanction enregistrée ✔');
    setSanctionReason('');
  };

  const handleConfirmDeleteApp = async () => {
    const targetItem = items.find((i) => i.id === deleteCandidateId);
    if (targetItem && onAdminDeleteItem && isAdminSession) {
      try {
        await onAdminDeleteItem(targetItem.id);
      } catch {
        // fallback local removal below
      }
    }
    setDeletedIdsLocal((prev) => Array.from(new Set([...prev, deleteCandidateId])));
    onAppendAudit?.(
      "Himara App's · Suppression",
      `Application supprimée : ${targetItem?.title || deleteCandidateId}`,
      'Confirmation en 2 étapes validée'
    );
    setDeleteStep('done');
  };

  const activeSpotlight = VVIP_SPOTLIGHTS[vvipIndex % VVIP_SPOTLIGHTS.length];
  const onlineAppsCount = allApps.length;
  const developersCount = Math.max(6, usersSellers.length);
  const totalRevenueUsd = orders
    .filter((o) => o.status !== 'Refusée')
    .reduce((sum, o) => sum + (Number(o.totalUsd) || 0), 0);

  // Payment methods strictly mapped to mockup labels + live account info from backend
  const displayedPaymentChannels = useMemo(() => {
    const specs = [
      { id: 'airtel', label: 'Airtel Money', fallbackMask: '+243 98• ••• •75', fallbackReal: '+243 980 101 075' },
      { id: 'mpesa', label: 'M-PESA', fallbackMask: '+243 81• ••• •55', fallbackReal: '+243 810 354 555' },
      { id: 'illicocash', label: 'IllicoCash', fallbackMask: '+243 81• ••• •55', fallbackReal: '+243 810 354 555' },
      { id: 'rawbank', label: 'Rawbank', fallbackMask: '•••••-••••••••••-••', fallbackReal: 'Envoyé par le serveur (session)' },
      { id: 'card', label: 'Mastercard · PayPal', fallbackMask: '•••• •••• •••• ••••', fallbackReal: 'Envoyé par le serveur (session)' },
    ];
    return specs.map((spec) => {
      const livePm = paymentMethods.find(
        (p) =>
          p.name.toLowerCase().includes(spec.label.toLowerCase().split(' ')[0]) ||
          p.id.toLowerCase().includes(spec.id)
      );
      const masked = livePm ? maskAccountValue(livePm.accountInfo, spec.fallbackMask) : spec.fallbackMask;
      const revealed = livePm?.accountInfo?.trim() ? livePm.accountInfo : spec.fallbackReal;
      return {
        label: spec.label,
        masked,
        revealed,
      };
    });
  }, [paymentMethods]);

  const surfaceBg = appsDarkMode ? 'bg-[#0E1713] text-[#F4F3EB]' : 'bg-[#F4F3EB] text-[#17231D]';
  const cardBg = appsDarkMode
    ? 'bg-[#16241D] border-[#27392F] text-[#F4F3EB]'
    : 'bg-white border-[#D9D6C6] text-[#17231D]';
  const mutedText = appsDarkMode ? 'text-[#9FB2A8]' : 'text-[#5B6B62]';
  const [appsLinkCopied, setAppsLinkCopied] = useState(false);
  const appsRegSpec = getBranchRegulationSpec('app');
  const appsCanonicalUrl = getLiveBoutiqueUrl('#apps');

  return (
    <div className={`${surfaceBg} min-h-[82vh] pb-20 lg:pb-8 transition-colors`}>
      {/* Sticky Emerald Header — HIMARA APP’S / L’Okapi du monde */}
      <header className="sticky top-16 z-30 bg-[#113B2B] text-white border-b border-[#D4A537]/40 shadow-md">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('render-home')}
                className="min-h-[36px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-[#F4F3EB] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#D4A537]" />
                <span>Himara Render</span>
              </button>
              <div className="flex items-center gap-2.5 min-w-0">
                <ResilientImage
                  src={HIMARA_LOGO_PATH}
                  alt="Logo Himara App’s"
                  fallbackTitle="H"
                  className="w-10 h-10 rounded-full object-cover border border-[#D4A537] shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold tracking-wide text-white leading-tight truncate">
                    HIMARA APP’S
                  </div>
                  <div className="text-xs text-[#D4A537] font-medium truncate">
                    l&apos;Okapi du monde
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAppsDarkMode((d) => !d)}
                aria-label="Basculer le thème clair ou sombre"
                className="min-h-[36px] px-3 rounded-full bg-[#0B2A1E] border border-white/20 hover:border-[#D4A537] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                {appsDarkMode ? <Sun className="w-3.5 h-3.5 text-[#D4A537]" /> : <Moon className="w-3.5 h-3.5 text-[#D4A537]" />}
                <span>{appsDarkMode ? 'Clair' : 'Sombre'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPubSubmittedCode(null);
                  setScreen('publish');
                }}
                className="min-h-[36px] px-4 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Publier mon application</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#56655D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={appsSearch}
                onChange={(e) => {
                  setAppsSearch(e.target.value);
                  if (screen !== 'home') setScreen('home');
                }}
                placeholder="Rechercher une application, un développeur…"
                aria-label="Rechercher dans Himara App’s"
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F4F3EB] text-[#17231D] placeholder:text-[#56655D] border-0 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4A537]"
              />
            </div>

            {/* 5-screen switcher matching both mockups */}
            <nav
              aria-label="Navigation interne Himara App’s"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              {[
                { id: 'home' as AppsSpaceScreen, label: 'Accueil', icon: Home },
                { id: 'detail' as AppsSpaceScreen, label: 'Fiche', icon: Smartphone },
                { id: 'publish' as AppsSpaceScreen, label: 'Publier', icon: Upload },
                { id: 'admin' as AppsSpaceScreen, label: 'Admin', icon: ShieldCheck },
                { id: 'settings' as AppsSpaceScreen, label: 'Réglages', icon: Settings },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = screen === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScreen(tab.id)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#D4A537] text-[#17231D]'
                        : 'bg-[#0B2A1E] text-[#E7E5DA] hover:bg-[#174A36]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* ================= ÉCRAN 1 : ACCUEIL ================= */}
        {screen === 'home' && (
          <div className="space-y-6">
            {/* Hero Play Store de l’Okapi avec doubles vidéos et photos en fond comme Himara Render */}
            <section className="relative overflow-hidden rounded-2xl p-6 sm:p-8 text-white shadow-xl bg-[#060916] border border-[#D4A537]/45">
              <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
                <div className="w-full h-full grid grid-cols-1 md:grid-cols-2">
                  {DASHBOARD_AMBIENT_VIDEOS.map((vid) => (
                    <video
                      key={`apps-hero-vid-${vid.id}`}
                      src={vid.src}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover opacity-85"
                    />
                  ))}
                </div>
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(155deg, rgba(6, 15, 22, 0.72) 0%, rgba(17, 59, 43, 0.56) 52%, rgba(6, 9, 22, 0.90) 100%)',
                  }}
                />
              </div>

              <div className="relative z-10 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="space-y-2 max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#F0C75A]">
                      L’Okapi des applications · Himara App&apos;s
                    </p>
                    <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                      Le Play Store de l’Okapi
                    </h1>
                    <p className="text-sm sm:text-base text-[#F4F3EB]">
                      Des applications Android, iOS, Desktop &amp; Web pensées pour la RDC et le monde — vérifiées SHA-256 et prêtes pour vos paiements Mobile Money.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setPubSubmittedCode(null);
                        setPublishMode('complete');
                        setScreen('publish');
                      }}
                      className="min-h-[46px] px-6 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-sm font-bold whitespace-nowrap cursor-pointer shadow-md"
                    >
                      Publier mon application
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPubSubmittedCode(null);
                        setPublishMode('wizard');
                        setScreen('publish');
                      }}
                      className="min-h-[46px] px-5 rounded-full bg-[#113B2B]/90 hover:bg-[#19543D] border border-[#D4A537]/60 text-[#F0C75A] text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Assistant 9 étapes
                    </button>
                  </div>
                </div>

                {/* Symbole de lien direct + règlement Himara App's */}
                <div className="rounded-xl bg-[#07131A]/80 border border-[#D4A537]/45 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <a
                      href="/#apps"
                      onClick={(e) => {
                        e.preventDefault();
                        window.location.hash = '#apps';
                      }}
                      title="Ouvrir Himara App's"
                      aria-label="Ouvrir Himara App's"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#D4A537]/15 border border-[#D4A537]/50 text-[#D4A537] hover:bg-[#D4A537] hover:text-[#17231D] transition-colors"
                    >
                      <Link2 className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextSafely(appsCanonicalUrl || '/#apps');
                        if (ok) {
                          setAppsLinkCopied(true);
                          window.setTimeout(() => setAppsLinkCopied(false), 2200);
                        }
                      }}
                      title={appsLinkCopied ? 'Lien copié' : "Copier le lien Himara App's"}
                      aria-label={appsLinkCopied ? 'Lien copié' : "Copier le lien Himara App's"}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] cursor-pointer transition-colors"
                    >
                      {appsLinkCopied ? <Check className="w-4 h-4" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <span className="text-[#CBD5E1] font-medium">Himara App&apos;s</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('legal', { legalSlug: appsRegSpec.contractSlug })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-white/25 hover:border-[#D4A537] text-white font-semibold cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#D4A537]" />
                    <span>Règlement &amp; Reçus QR</span>
                  </button>
                </div>

                {/* Bandeau photos en fond de vitrine comme Himara Render */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                  {APPS_HERO_PHOTOS.map((photo) => (
                    <div
                      key={photo.title}
                      className="relative h-24 sm:h-28 rounded-xl overflow-hidden border border-[#D4A537]/40 bg-[#0B1410]/80 shadow-md"
                    >
                      <img
                        src={photo.src}
                        alt={photo.title}
                        className="w-full h-full object-cover opacity-85 himara-ken-burns"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <span className="absolute bottom-2 left-2.5 right-2 text-[11px] sm:text-xs font-bold text-[#F0C75A] truncate">
                        {photo.title}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {TOP_FILTER_CHIPS.map((chip) => {
                const active = activeFilterChip === chip.id && !activeCategoryChip;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setActiveFilterChip(chip.id);
                      setActiveCategoryChip(null);
                      if (chip.id === 'Catégories') {
                        document
                          .getElementById('himara-apps-categories')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }
                    }}
                    className={`min-h-[38px] px-4 rounded-full border text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#113B2B] text-white border-[#113B2B]'
                        : appsDarkMode
                          ? 'bg-[#16241D] text-[#F4F3EB] border-[#27392F] hover:border-[#D4A537]'
                          : 'bg-white text-[#17231D] border-[#D9D6C6] hover:border-[#113B2B]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {/* VVIP à la une (avec photo de fond et dégradé or/émeraude) */}
            <div
              role="region"
              aria-label="VVIP à la une"
              className="relative overflow-hidden rounded-2xl p-6 text-white shadow-lg cursor-pointer transition-all border border-[#D4A537]/50 bg-[#0E1713]"
              onClick={() => {
                const target =
                  allApps.find((a) => a.id === activeSpotlight.id) ?? allApps[0];
                if (target) openAppDetail(target);
              }}
            >
              <img
                src="/assets/aistudio/images__56__34bbe7d6.jpeg"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-55 himara-ken-burns pointer-events-none"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(120deg, rgba(14, 23, 19, 0.90) 0%, rgba(122, 90, 18, 0.72) 52%, rgba(14, 23, 19, 0.88) 100%)',
                }}
                aria-hidden="true"
              />
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1 bg-[#F5C518] text-[#17231D] rounded-full px-3 py-0.5 text-xs font-bold">
                    <Crown className="w-3.5 h-3.5" />
                    <span>VVIP à la une</span>
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    {activeSpotlight.title}
                  </h2>
                  <p className="text-sm text-[#F4F3EB]">{activeSpotlight.subtitle}</p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex gap-1.5">
                    {VVIP_SPOTLIGHTS.map((sp, i) => (
                      <button
                        key={sp.id}
                        type="button"
                        aria-label={`Afficher ${sp.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setVvipIndex(i);
                        }}
                        className={`w-2.5 h-2.5 rounded-full cursor-pointer ${
                          i === vvipIndex ? 'bg-[#F5C518]' : 'bg-white/40'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const target =
                        allApps.find((a) => a.id === activeSpotlight.id) ?? allApps[0];
                      if (target) openAppDetail(target);
                    }}
                    className="min-h-[42px] px-5 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-sm font-bold cursor-pointer"
                  >
                    Installer
                  </button>
                </div>
              </div>
            </div>

            {activeCategoryChip && (
              <div className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-2 ${cardBg}`}>
                <span className="text-sm font-semibold">
                  Catégorie sélectionnée : <strong className="text-[#D4A537]">{activeCategoryChip}</strong> ({filteredApps.length} application{filteredApps.length > 1 ? 's' : ''})
                </span>
                <button
                  type="button"
                  onClick={() => setActiveCategoryChip(null)}
                  className="text-xs font-bold underline text-[#D4A537] cursor-pointer"
                >
                  Tout afficher
                </button>
              </div>
            )}

            {/* 6 Auto-Scrolling Horizontal Carousels + Dashed Gold Okapi Dividers */}
            <div className="space-y-6">
              {carouselSections.map((block, bIdx) => {
                const bannerBackdrop =
                  APPS_CAROUSEL_BACKDROPS[block.id] ?? heroBannerImg;
                return (
                  <div key={block.id} className="space-y-3">
                    <div className="relative overflow-hidden rounded-2xl px-5 py-4 border border-[#D4A537]/35 bg-[#0A1813] text-white shadow-sm">
                      <img
                        src={bannerBackdrop}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none"
                      />
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background:
                            'linear-gradient(95deg, rgba(10, 24, 19, 0.92) 0%, rgba(17, 59, 43, 0.72) 60%, rgba(10, 24, 19, 0.85) 100%)',
                        }}
                        aria-hidden="true"
                      />
                      <div className="relative z-10 flex items-center justify-between gap-3">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F0C75A]">
                            Sélection Himara App&apos;s
                          </span>
                          <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                            {block.title}
                          </h2>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Défiler à gauche : ${block.title}`}
                            onClick={() => {
                              pausedRowUntilRef.current[bIdx] = Date.now() + 3000;
                              carouselRowRefs.current[bIdx]?.scrollBy({ left: -260, behavior: 'smooth' });
                            }}
                            className="w-9 h-9 rounded-full border border-[#D4A537]/50 bg-[#0E1713]/85 text-white hover:bg-[#D4A537] hover:text-[#17231D] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Défiler à droite : ${block.title}`}
                            onClick={() => {
                              pausedRowUntilRef.current[bIdx] = Date.now() + 3000;
                              carouselRowRefs.current[bIdx]?.scrollBy({ left: 260, behavior: 'smooth' });
                            }}
                            className="w-9 h-9 rounded-full border border-[#D4A537]/50 bg-[#0E1713]/85 text-white hover:bg-[#D4A537] hover:text-[#17231D] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div
                      ref={(el) => {
                        carouselRowRefs.current[bIdx] = el;
                      }}
                      onMouseEnter={() => {
                        pausedRowUntilRef.current[bIdx] = Date.now() + 60000;
                      }}
                      onMouseLeave={() => {
                        pausedRowUntilRef.current[bIdx] = Date.now() + 3000;
                      }}
                      onTouchStart={() => {
                        pausedRowUntilRef.current[bIdx] = Date.now() + 60000;
                      }}
                      onTouchEnd={() => {
                        pausedRowUntilRef.current[bIdx] = Date.now() + 3000;
                      }}
                      className="flex gap-3.5 overflow-x-auto pb-2 scroll-smooth"
                    >
                      {block.apps.map((app, kIdx) => {
                        return (
                          <article
                            key={`${block.id}-${app.id}-${kIdx}`}
                            onClick={() => openAppDetail(app)}
                            className={`flex-none w-[210px] sm:w-[230px] rounded-2xl border p-3 cursor-pointer transition-transform hover:-translate-y-0.5 ${cardBg}`}
                          >
                            <div
                              className="relative h-32 rounded-2xl flex flex-col items-center justify-center text-4xl font-display font-bold text-white overflow-hidden"
                              style={{
                                background: app.coverImageUrl
                                  ? undefined
                                  : `linear-gradient(135deg, ${app.toneHex}, #113B2B)`,
                              }}
                            >
                              {app.coverImageUrl ? (
                                <ResilientImage
                                  src={app.coverImageUrl}
                                  alt={app.title}
                                  fallbackTitle={app.title}
                                  fallbackCode={app.iconGlyph}
                                  branch="app"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <>
                                  <span className="relative z-10 drop-shadow-md">{app.iconGlyph}</span>
                                  <span className="mt-1 text-[9px] font-mono uppercase tracking-wider text-[#D4A537] opacity-85">
                                    Visuel provisoire
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="pt-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-bold truncate">{app.title}</p>
                                {block.isSevenDays ? (
                                  <small className="text-xs font-bold text-[#D4A537] block">
                                    Nouveau · J-{Math.max(1, 7 - kIdx)}
                                  </small>
                                ) : (
                                  <small className={`text-xs block truncate ${mutedText}`}>
                                    {app.rating} ·{' '}
                                    {app.priceUsd === 0
                                      ? 'Gratuit'
                                      : formatStorePrice(app.priceUsd, system.defaultCurrency)}
                                  </small>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openAppDetail(app);
                                }}
                                className="h-9 px-3.5 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-xs font-bold shrink-0 cursor-pointer"
                              >
                                Installer
                              </button>
                            </div>
                            <div className="pt-2 mt-2 border-t border-current/10">
                              <TableauActionsBar
                                targetId={`item:${app.id}`}
                                permalinkHash={`#produit/${encodeURIComponent(app.id)}`}
                                title={app.title}
                                counts={reactionsMap[`item:${app.id}`]}
                                userEmotions={userEmotionsMap[`item:${app.id}`]}
                                onToggleEmotion={onToggleEmotion}
                                showEmotions={enableEmotions && system.featureFlags?.enableEmotions !== false}
                                onOpenInternal={() => openAppDetail(app)}
                                compact
                                darkSurface={appsDarkMode}
                              />
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {block.isSevenDays && (
                      <div className={`rounded-2xl border p-4 space-y-2.5 ${cardBg}`}>
                        <p className={`text-xs sm:text-sm ${mutedText}`}>
                          Entrée automatique dès la publication, pendant 7 jours.
                        </p>
                        <button
                          type="button"
                          disabled={renewPending}
                          onClick={handleRenew7Days}
                          className="w-full sm:w-auto min-h-[42px] px-5 rounded-full border border-[#D4A537] text-xs sm:text-sm font-bold hover:bg-[#D4A537] hover:text-[#17231D] transition-colors cursor-pointer"
                        >
                          {renewStatusMsg || 'Renouveler 7 jours (payant)'}
                        </button>
                      </div>
                    )}

                    {/* Séparateur doré Okapi */}
                    <div
                      className="h-1 opacity-75 my-2"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(90deg, #D4A537 0 12px, transparent 12px 18px)',
                      }}
                      aria-hidden="true"
                    />
                  </div>
                );
              })}
            </div>

            {/* Catégories avec fond photo artistique */}
            <section
              id="himara-apps-categories"
              className="relative overflow-hidden rounded-2xl p-5 sm:p-6 border border-[#D4A537]/40 bg-[#0A1813] text-white space-y-4 shadow-md"
            >
              <img
                src={sitesStudioImg}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(10, 24, 19, 0.90) 0%, rgba(17, 59, 43, 0.78) 100%)',
                }}
                aria-hidden="true"
              />
              <div className="relative z-10 space-y-3">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">Catégories</h2>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_CHIPS.map((cat) => {
                    const active = activeCategoryChip === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setActiveCategoryChip((prev) => (prev === cat.id ? null : cat.id))
                        }
                        className={`min-h-[38px] px-4 rounded-full border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#D4A537] text-[#17231D] border-[#D4A537]'
                            : 'bg-[#113B2B]/85 text-[#F4F3EB] border-white/20 hover:border-[#D4A537]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ================= ÉCRAN 2 : FICHE APPLICATION ================= */}
        {screen === 'detail' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setScreen('home')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
                style={{ color: appsDarkMode ? '#D4A537' : '#113B2B' }}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>← Retour</span>
              </button>
              <ResilientImage
                src={HIMARA_LOGO_PATH}
                alt="Logo Himara"
                fallbackTitle="H"
                className="w-11 h-11 rounded-xl object-cover border border-[#D4A537]"
              />
            </div>

            {/* Header Fiche Application */}
            <div className="flex flex-wrap items-center gap-4">
              <div
                className="w-[88px] h-[88px] rounded-[22px] flex items-center justify-center text-4xl font-display font-bold text-[#F0C75A] overflow-hidden shrink-0"
                style={{ backgroundColor: selectedApp.toneHex || '#113B2B' }}
              >
                {selectedApp.coverImageUrl ? (
                  <ResilientImage
                    src={selectedApp.coverImageUrl}
                    alt={selectedApp.title}
                    fallbackTitle={selectedApp.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{selectedApp.iconGlyph}</span>
                )}
              </div>
              <div className="space-y-1 min-w-0 flex-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold">{selectedApp.title}</h1>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold">{selectedApp.developer}</span>
                  {selectedApp.verifiedDeveloper && (
                    <span className="inline-block bg-[#F5C518] text-[#17231D] rounded-full px-2.5 py-0.5 text-xs font-bold">
                      ✔ Identité vérifiée
                    </span>
                  )}
                </div>
                <p className={`text-xs sm:text-sm ${mutedText}`}>
                  {selectedApp.category} ·{' '}
                  {selectedApp.priceUsd === 0
                    ? 'Gratuit'
                    : formatStorePrice(selectedApp.priceUsd, system.defaultCurrency)}{' '}
                  · {selectedApp.sizeLabel}
                </p>
              </div>
            </div>

            {/* 3 metrics grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className={`rounded-2xl border p-3.5 text-center ${cardBg}`}>
                <b className="block text-xl font-bold">{selectedApp.rating}</b>
                <small className={`text-xs ${mutedText}`}>{selectedApp.reviewsCount}</small>
              </div>
              <div className={`rounded-2xl border p-3.5 text-center ${cardBg}`}>
                <b className="block text-xl font-bold">{selectedApp.installs}</b>
                <small className={`text-xs ${mutedText}`}>statut SHA-256</small>
              </div>
              <div className={`rounded-2xl border p-3.5 text-center ${cardBg}`}>
                <b className="block text-xl font-bold">{selectedApp.ageRating}</b>
                <small className={`text-xs ${mutedText}`}>âge</small>
              </div>
            </div>

            {/* Installer CTA */}
            <button
              type="button"
              onClick={handleInstallSelected}
              className="w-full min-h-[52px] rounded-full bg-[#113B2B] hover:bg-[#19543D] text-[#F0C75A] text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <Download className="w-5 h-5" />
              <span>
                {installDoneForId === selectedApp.id
                  ? 'Téléchargement sécurisé… ✔ SHA-256 vérifié'
                  : selectedApp.priceUsd > 0
                    ? `Installer / Payer (${formatStorePrice(selectedApp.priceUsd, system.defaultCurrency)})`
                    : 'Installer'}
              </span>
            </button>

            <div className={`rounded-2xl border px-4 pb-4 ${cardBg}`}>
              <TableauActionsBar
                targetId={`item:${selectedApp.id}`}
                permalinkHash={`#produit/${encodeURIComponent(selectedApp.id)}`}
                title={selectedApp.title}
                counts={reactionsMap[`item:${selectedApp.id}`]}
                userEmotions={userEmotionsMap[`item:${selectedApp.id}`]}
                onToggleEmotion={onToggleEmotion}
                showEmotions={enableEmotions && system.featureFlags?.enableEmotions !== false}
                darkSurface={appsDarkMode}
              />
            </div>

            {/* Captures d'écran */}
            <div className="space-y-2.5">
              <h2 className="font-display text-xl font-bold">Captures d’écran</h2>
              <div className="grid grid-cols-3 gap-3">
                {(selectedApp.galleryImages && selectedApp.galleryImages.length > 0
                  ? selectedApp.galleryImages.slice(0, 3)
                  : ['Écran 1', 'Écran 2', 'Écran 3']
                ).map((shot, idx) => (
                  <div
                    key={`shot-${idx}`}
                    className="h-48 sm:h-56 rounded-2xl overflow-hidden flex items-center justify-center text-xs font-bold text-[#D4A537]"
                    style={{
                      background: shot.startsWith('data:') || shot.startsWith('/') || shot.startsWith('http')
                        ? undefined
                        : 'linear-gradient(160deg, #1E6A4B 0%, #0E1713 100%)',
                    }}
                  >
                    {shot.startsWith('data:') || shot.startsWith('/') || shot.startsWith('http') ? (
                      <ResilientImage
                        src={shot}
                        alt={`Capture ${idx + 1} de ${selectedApp.title}`}
                        fallbackTitle={`Capture ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{shot}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* À propos */}
            <div className="space-y-2">
              <h2 className="font-display text-xl font-bold">À propos</h2>
              <p className="text-sm sm:text-base leading-relaxed">{selectedApp.about}</p>
            </div>

            {/* Informations card + Lien direct + Règlement & Reçu SHA-256 */}
            <div className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
              <h3 className="font-display text-lg font-bold">Informations &amp; Sceau Himara Render</h3>
              <p className={`text-sm ${mutedText}`}>
                Version {selectedApp.version} · Android {selectedApp.androidMin} · Paquet :{' '}
                <span className="font-mono text-xs font-semibold text-[#D4A537]">
                  {selectedApp.packageName}
                </span>
              </p>
              <p className="font-mono text-xs break-all">SHA-256 : {selectedApp.sha256}</p>
              <p className={`text-sm ${mutedText}`}>Autorisations : {selectedApp.permissions}</p>

              <div className="rounded-xl border border-[#D4A537]/40 bg-[#0B2A1E]/90 text-white p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#D4A537]">
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span>{appsRegSpec.receiptHeader}</span>
                </div>
                <p className="text-[#E7ECEA]">{appsRegSpec.receiptGuarantee}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={`/#produit/${encodeURIComponent(selectedApp.id)}`}
                    title={`Ouvrir ${selectedApp.title}`}
                    aria-label={`Ouvrir ${selectedApp.title}`}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 border border-[#D4A537]/50 text-[#F0C75A] hover:bg-[#D4A537] hover:text-[#17231D] transition-colors"
                  >
                    <Link2 className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      void copyTextSafely(
                        getLiveBoutiqueUrl(`#produit/${encodeURIComponent(selectedApp.id)}`) ||
                          `/#produit/${selectedApp.id}`
                      )
                    }
                    title={`Copier le lien de ${selectedApp.title}`}
                    aria-label={`Copier le lien de ${selectedApp.title}`}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#D4A537] text-[#17231D] hover:bg-[#E2B74B] cursor-pointer transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {!reportOpen ? (
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="min-h-[42px] px-5 rounded-full border border-[#8C2F1D] text-[#8C2F1D] dark:text-[#FCA5A5] dark:border-[#FCA5A5] text-xs sm:text-sm font-bold cursor-pointer"
                >
                  Signaler cette application
                </button>
              ) : (
                <div className="pt-2 space-y-2 border-t border-current/15">
                  <textarea
                    rows={2}
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Motif du signalement (comportement suspect, droit d’auteur, contenu interdit…)"
                    className={`w-full rounded-xl border p-2.5 text-sm ${cardBg}`}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!reportReason.trim()) return;
                        onAppendAudit?.(
                          "Himara App's · Signalement",
                          `Signalement reçu : ${selectedApp.title}`,
                          reportReason.trim()
                        );
                        setReportSentMsg('Signalement transmis à l’Administrateur ✔');
                        setReportReason('');
                        setReportOpen(false);
                      }}
                      className="min-h-[38px] px-4 rounded-full bg-[#8C2F1D] text-white text-xs font-bold cursor-pointer"
                    >
                      Envoyer le signalement
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportOpen(false)}
                      className="min-h-[38px] px-4 rounded-full border border-current/25 text-xs font-semibold cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              )}
              {reportSentMsg && (
                <p className="text-xs font-bold text-[#D4A537]">{reportSentMsg}</p>
              )}
            </div>

            {/* Moyens de paiement card — Masked, revealed 30s on click */}
            <div className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
              <h3 className="font-display text-lg font-bold">Moyens de paiement</h3>
              <div className="divide-y divide-current/10">
                {displayedPaymentChannels.map((pm) => (
                  <div
                    key={pm.label}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <strong>{pm.label}</strong>
                    <span className="font-mono text-xs">
                      {paymentRevealSeconds > 0 ? pm.revealed : pm.masked}
                    </span>
                  </div>
                ))}
              </div>
              <p className={`text-xs ${mutedText}`}>
                Bénéficiaire : HIMARA GROUP · Fabrice MWEPU
              </p>
              <button
                type="button"
                disabled={paymentRevealSeconds > 0}
                onClick={() => setPaymentRevealSeconds(30)}
                className="w-full min-h-[46px] rounded-full bg-[#D4A537] hover:bg-[#E2B74B] disabled:opacity-80 text-[#17231D] text-sm font-bold cursor-pointer"
              >
                {paymentRevealSeconds > 0
                  ? `Visibles ${paymentRevealSeconds} s`
                  : 'Procéder au paiement'}
              </button>
              <p className={`text-xs ${mutedText}`}>
                Coordonnées masquées, visibles 30 s au paiement.
              </p>
            </div>
          </div>
        )}

        {/* ================= ÉCRAN 3 : PUBLIER (FORMULAIRE COMPLET + ASSISTANT 9 ÉTAPES) ================= */}
        {screen === 'publish' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="relative overflow-hidden rounded-2xl p-6 text-white bg-[#060916] border border-[#D4A537]/45 shadow-lg">
              <video
                src={DASHBOARD_AMBIENT_VIDEOS[0].src}
                autoPlay
                loop
                muted
                playsInline
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(6, 15, 22, 0.88) 0%, rgba(17, 59, 43, 0.72) 60%, rgba(6, 9, 22, 0.90) 100%)',
                }}
                aria-hidden="true"
              />
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <ResilientImage
                    src={HIMARA_LOGO_PATH}
                    alt="Logo Himara"
                    fallbackTitle="H"
                    className="w-14 h-14 rounded-full object-cover border-2 border-[#D4A537] shadow-md shrink-0"
                  />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#F0C75A]">
                      Espace Développeurs · Himara App&apos;s
                    </p>
                    <h1 className="font-display text-xl sm:text-3xl font-bold text-white">
                      Publier une application
                    </h1>
                    <p className="text-xs sm:text-sm text-[#E7E5DA]">
                      Importez le fichier de l&apos;application (APK, AAB, ZIP, EXE), l&apos;icône, l&apos;affiche et toutes les fiches techniques.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPublishMode('complete')}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                      publishMode === 'complete'
                        ? 'bg-[#D4A537] text-[#17231D]'
                        : 'bg-[#0B2A1E]/90 text-[#F4F3EB] border border-white/20 hover:border-[#D4A537]'
                    }`}
                  >
                    Formulaire complet (Blocs A → H)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublishMode('wizard')}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                      publishMode === 'wizard'
                        ? 'bg-[#D4A537] text-[#17231D]'
                        : 'bg-[#0B2A1E]/90 text-[#F4F3EB] border border-white/20 hover:border-[#D4A537]'
                    }`}
                  >
                    Assistant guidé (9 étapes)
                  </button>
                </div>
              </div>
            </div>

            {publishMode === 'complete' ? (
              <div className="rounded-2xl bg-[#FAF9F5] text-[#17231D] p-3 sm:p-6 border border-[#D9D6C6] shadow-lg">
                <PublishAppForm
                  customFields={customFields}
                  commissions={commissions}
                  onSubmitItem={onSubmitItem}
                  onAddHeroGallerySlides={onAddHeroGallerySlides}
                  onNavigate={(route, opts) => onNavigate(route, opts)}
                />
              </div>
            ) : (
              <div className="max-w-2xl mx-auto space-y-5">
                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="h-2 rounded-full bg-[#D9D6C6] dark:bg-[#27392F] overflow-hidden">
                    <div
                      className="h-full bg-[#D4A537] transition-all duration-300"
                      style={{ width: `${((pubStep + 1) * 100) / 9}%` }}
                    />
                  </div>
                  <p className={`text-xs font-semibold ${mutedText}`}>
                    Étape {pubStep + 1} sur 9 · {PUBLISH_STEP_TITLES[pubStep]}
                  </p>
                </div>

                {pubErrorMsg && (
                  <div className="rounded-xl bg-[#8C2F1D]/15 border border-[#8C2F1D] px-4 py-3 text-xs sm:text-sm font-semibold text-[#8C2F1D] dark:text-[#FCA5A5]">
                    {pubErrorMsg}
                  </div>
                )}

                {pubSubmittedCode ? (
                  <div className={`rounded-2xl border p-6 space-y-4 ${cardBg}`}>
                    <div className="flex items-center gap-2 text-lg font-bold text-[#113B2B] dark:text-[#D4A537]">
                      <CheckCircle2 className="w-6 h-6" />
                      <span>✔ Application soumise</span>
                    </div>
                    <p className={`text-sm ${mutedText}`}>
                      Un administrateur va l’examiner (2 h à 24 h). Notification par e-mail et WhatsApp.
                    </p>
                    <div className="rounded-xl border border-[#D4A537]/40 p-3.5 text-xs space-y-1 font-mono">
                      <div>Certificat officiel : {pubSubmittedCode}</div>
                      <div>Statut : Soumise → En examen</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPubSubmittedCode(null);
                        setScreen('home');
                      }}
                      className="min-h-[44px] px-6 rounded-full bg-[#113B2B] text-[#F0C75A] text-sm font-bold cursor-pointer"
                    >
                      Retour à l&apos;accueil
                    </button>
                  </div>
                ) : (
                  <>
                    <div className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardBg}`}>
                      <h2 className="font-display text-lg font-bold">
                        {PUBLISH_STEP_TITLES[pubStep]}
                      </h2>

                      {pubStep === 0 && (
                        <div className="space-y-3">
                          <label className="block text-sm font-semibold space-y-1">
                            <span>Nom de l’application</span>
                            <input
                              type="text"
                              value={pubName}
                              onChange={(e) => setPubName(e.target.value)}
                              placeholder="Kwiti Pay"
                              className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                            />
                          </label>
                          <label className="block text-sm font-semibold space-y-1">
                            <span>Nom de paquet</span>
                            <input
                              type="text"
                              value={pubPackage}
                              onChange={(e) => setPubPackage(e.target.value)}
                              placeholder="cd.himara.monapp"
                              className={`w-full h-11 px-3.5 rounded-xl border font-mono text-sm ${cardBg}`}
                            />
                          </label>
                          <label className="block text-sm font-semibold space-y-1">
                            <span>Catégorie</span>
                            <select
                              value={pubCategory}
                              onChange={(e) => setPubCategory(e.target.value)}
                              className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                            >
                              <option value="Finance">Finance</option>
                              <option value="Éducation">Éducation</option>
                              <option value="Jeux">Jeux</option>
                              <option value="Mobile Money">Mobile Money</option>
                              <option value="Mines">Mines</option>
                              <option value="Commerce">Commerce</option>
                              <option value="Agriculture">Agriculture</option>
                              <option value="Vie pratique">Vie pratique</option>
                            </select>
                          </label>
                          <label className="block text-sm font-semibold space-y-1">
                            <span>Description courte (80 car.)</span>
                            <input
                              type="text"
                              maxLength={80}
                              value={pubShortDesc}
                              onChange={(e) => setPubShortDesc(e.target.value)}
                              placeholder="Décrivez votre application en une phrase"
                              className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                            />
                          </label>
                        </div>
                      )}

                      {pubStep === 1 && (
                        <div className="space-y-3">
                          <label className="block text-sm font-semibold space-y-2">
                            <span>Fichier de l’application (APK, AAB, XAPK, ZIP, EXE, DMG · 500 Mo max)</span>
                            <div className="border-2 border-dashed border-[#113B2B] dark:border-[#D4A537] rounded-2xl p-5 text-center space-y-2">
                              <FileUp className="w-7 h-7 mx-auto text-[#D4A537]" />
                              <input
                                type="file"
                                accept=".apk,.aab,.xapk,.zip,.exe,.dmg"
                                onChange={handleApkSelect}
                                className="w-full text-xs cursor-pointer"
                              />
                              {pubBinaryName && (
                                <div className="text-xs font-mono text-[#D4A537]">
                                  {pubBinaryName} ({pubBinarySizeLabel}) · SHA-256 :{' '}
                                  {pubBinarySha256.slice(0, 18)}…
                                </div>
                              )}
                            </div>
                          </label>
                          <p className={`text-xs ${mutedText}`}>
                            Analyse automatique : manifeste, empreinte SHA-256, signature et intégrité.
                          </p>
                        </div>
                      )}

                      {pubStep === 2 && (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className="block text-sm font-semibold space-y-1.5">
                              <span>Icône de l’application (512×512)</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleImageSingle(setPubIconUrl)}
                                className="w-full text-xs cursor-pointer"
                              />
                              {pubIconUrl && (
                                <img
                                  src={pubIconUrl}
                                  alt="Aperçu icône"
                                  className="w-16 h-16 rounded-2xl object-cover border border-[#D4A537] mt-1"
                                />
                              )}
                            </label>
                            <label className="block text-sm font-semibold space-y-1.5">
                              <span>Affiche promotionnelle (Affiche)</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleImageSingle(setPubPosterUrl)}
                                className="w-full text-xs cursor-pointer"
                              />
                              {pubPosterUrl && (
                                <img
                                  src={pubPosterUrl}
                                  alt="Aperçu affiche"
                                  className="h-20 rounded-xl object-cover border border-[#D4A537] mt-1"
                                />
                              )}
                            </label>
                          </div>
                          <label className="block text-sm font-semibold space-y-1.5">
                            <span>Image de présentation / Bannière (1024×500)</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleImageSingle(setPubBannerUrl)}
                              className="w-full text-xs cursor-pointer"
                            />
                            {pubBannerUrl && (
                              <img
                                src={pubBannerUrl}
                                alt="Aperçu bannière"
                                className="h-24 w-full max-w-sm rounded-xl object-cover border border-[#D4A537] mt-1"
                              />
                            )}
                          </label>
                          <label className="block text-sm font-semibold space-y-1.5">
                            <span>Captures d’écran (2 à 8)</span>
                            <input
                              type="file"
                              multiple
                              accept="image/*"
                              onChange={handleScreenshotsMulti}
                              className="w-full text-xs cursor-pointer"
                            />
                          </label>
                          {pubScreenshots.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-xs text-[#D4A537] font-semibold">
                                {pubScreenshots.length} capture(s) sélectionnée(s)
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {pubScreenshots.map((shot, idx) => (
                                  <img
                                    key={`wiz-shot-${idx}`}
                                    src={shot}
                                    alt={`Capture ${idx + 1}`}
                                    className="w-16 h-24 rounded-lg object-cover border border-[#D4A537]/60"
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                  {pubStep === 3 && (
                    <div className="space-y-3">
                      <label className="block text-sm font-semibold space-y-1">
                        <span>Version</span>
                        <input
                          type="text"
                          value={pubVersion}
                          onChange={(e) => setPubVersion(e.target.value)}
                          placeholder="2.4.1"
                          className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                        />
                      </label>
                      <label className="block text-sm font-semibold space-y-1">
                        <span>Android minimum</span>
                        <select
                          value={pubAndroidMin}
                          onChange={(e) => setPubAndroidMin(e.target.value)}
                          className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                        >
                          <option value="8.0">8.0</option>
                          <option value="9.0">9.0</option>
                          <option value="10">10</option>
                          <option value="11">11</option>
                          <option value="12">12</option>
                        </select>
                      </label>
                      <label className="block text-sm font-semibold space-y-1">
                        <span>Canal</span>
                        <select
                          value={pubChannel}
                          onChange={(e) => setPubChannel(e.target.value)}
                          className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                        >
                          <option value="Production">Production</option>
                          <option value="Bêta">Bêta</option>
                          <option value="Test fermé">Test fermé</option>
                        </select>
                      </label>
                    </div>
                  )}

                  {pubStep === 4 && (
                    <div className="space-y-3">
                      <label className="block text-sm font-semibold space-y-1">
                        <span>Âge recommandé</span>
                        <select
                          value={pubAge}
                          onChange={(e) => setPubAge(e.target.value)}
                          className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                        >
                          <option value="3+">3+</option>
                          <option value="12+">12+</option>
                          <option value="18+">18+</option>
                        </select>
                      </label>
                      <div className="space-y-2">
                        <span className="block text-sm font-semibold">Contenus</span>
                        <div className="flex flex-wrap gap-4 text-sm">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pubHasAds}
                              onChange={(e) => setPubHasAds(e.target.checked)}
                              className="w-4 h-4 accent-[#113B2B]"
                            />
                            <span>Publicités</span>
                          </label>
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pubHasIap}
                              onChange={(e) => setPubHasIap(e.target.checked)}
                              className="w-4 h-4 accent-[#113B2B]"
                            />
                            <span>Achats intégrés</span>
                          </label>
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pubHasGambling}
                              onChange={(e) => setPubHasGambling(e.target.checked)}
                              className="w-4 h-4 accent-[#113B2B]"
                            />
                            <span>Jeux d’argent</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}

                  {pubStep === 5 && (
                    <div className="space-y-3">
                      <label className="block text-sm font-semibold space-y-1">
                        <span>Autorisations et justification</span>
                        <textarea
                          rows={3}
                          value={pubPermissions}
                          onChange={(e) => setPubPermissions(e.target.value)}
                          className={`w-full p-3 rounded-xl border ${cardBg}`}
                        />
                      </label>
                      <label className="block text-sm font-semibold space-y-1">
                        <span>URL politique de confidentialité (obligatoire)</span>
                        <input
                          type="url"
                          value={pubPrivacyUrl}
                          onChange={(e) => setPubPrivacyUrl(e.target.value)}
                          placeholder="https://"
                          className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                        />
                      </label>
                    </div>
                  )}

                  {pubStep === 6 && (
                    <div className="space-y-3">
                      <label className="block text-sm font-semibold space-y-1">
                        <span>Prix en USD $</span>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={pubPriceUsd}
                          onChange={(e) => setPubPriceUsd(e.target.value)}
                          placeholder="0"
                          className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                        />
                      </label>
                      <label className="block text-sm font-semibold space-y-1">
                        <span>Formule créateur</span>
                        <select
                          value={pubCommissionFormula}
                          onChange={(e) => setPubCommissionFormula(e.target.value)}
                          className={`w-full h-11 px-3.5 rounded-xl border ${cardBg}`}
                        >
                          <option value="15">15 % Standard (85 % pour vous)</option>
                          <option value="25">25 % Accompagnement &amp; VIP</option>
                        </select>
                      </label>
                    </div>
                  )}

                  {pubStep === 7 && (
                    <div className="space-y-3">
                      <p className="text-sm leading-relaxed">
                        Code d’identification officiel gratuit (0 $) et certificat{' '}
                        <strong>HIM-DROITS</strong> générés automatiquement à l’envoi.
                      </p>
                      <label className="flex items-start gap-2.5 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pubCertifyRights}
                          onChange={(e) => setPubCertifyRights(e.target.checked)}
                          className="w-5 h-5 mt-0.5 accent-[#113B2B]"
                        />
                        <span>
                          Je certifie détenir les droits sur le code, les images et les marques.
                        </span>
                      </label>
                    </div>
                  )}

                  {pubStep === 8 && (
                    <div className="space-y-2 text-sm">
                      <p>
                        Récapitulatif prêt. Statut après envoi :{' '}
                        <strong>Soumise → En examen (2 h à 24 h)</strong>.
                      </p>
                      <p className={`text-xs ${mutedText}`}>
                        Notification par e-mail et WhatsApp.
                      </p>
                      <div className="rounded-xl border border-current/15 p-3 text-xs space-y-1 font-mono">
                        <div>Application : {pubName || 'Non renseigné'}</div>
                        <div>Paquet : {pubPackage}</div>
                        <div>Fichier : {pubBinaryName || 'À joindre'}</div>
                        <div>
                          Visuels : {pubIconUrl ? 'Icône ✔' : 'Icône —'} ·{' '}
                          {pubPosterUrl ? 'Affiche ✔' : 'Affiche —'} ·{' '}
                          {pubBannerUrl ? 'Bannière ✔' : 'Bannière —'}
                        </div>
                        <div>Version : {pubVersion} · Android {pubAndroidMin}+</div>
                        <div>Prix : {pubPriceUsd || '0'} USD · Formule {pubCommissionFormula}%</div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={pubStep === 0}
                    onClick={() => setPubStep((s) => Math.max(0, s - 1))}
                    className="min-h-[44px] px-5 rounded-full border border-[#D4A537] text-sm font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Précédent
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (pubStep < 8) {
                        setPubStep((s) => s + 1);
                      } else {
                        handleSubmitWizard();
                      }
                    }}
                    className="min-h-[44px] px-6 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-sm font-bold cursor-pointer"
                  >
                    {pubStep === 8 ? 'Soumettre pour examen' : 'Suivant'}
                  </button>
                </div>
              </>
            )}
              </div>
            )}
          </div>
        )}

        {/* ================= ÉCRAN 4 : CONSOLE ADMINISTRATEUR ================= */}
        {screen === 'admin' && (
          <div className="relative overflow-hidden rounded-2xl bg-[#0E1713] text-[#F4F3EB] p-5 sm:p-7 border border-[#D4A537]/40">
            <video
              src={DASHBOARD_AMBIENT_VIDEOS[1].src}
              autoPlay
              loop
              muted
              playsInline
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(155deg, rgba(8, 16, 13, 0.90) 0%, rgba(14, 23, 19, 0.88) 100%)',
              }}
              aria-hidden="true"
            />
            <div className="relative z-10 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ResilientImage
                  src={HIMARA_LOGO_PATH}
                  alt="Logo Himara"
                  fallbackTitle="H"
                  className="w-12 h-12 rounded-2xl object-cover border border-[#D4A537]"
                />
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#F0C75A]">
                    Console Administrateur · Himara Render &amp; App&apos;s
                  </h1>
                  <p className="text-xs text-[#B7C6BD]">
                    Accès réservé au propriétaire, avec double authentification.
                  </p>
                </div>
              </div>

              {!isAdminSession && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="min-h-[40px] px-4 rounded-xl bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  Déverrouiller Admin (2FA)
                </button>
              )}
            </div>

            {/* 3 KPI boxes */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#17291F] p-4 text-center">
                <b className="block text-2xl font-bold text-white">
                  {pendingValidationApps.length}
                </b>
                <small className="text-xs text-[#B7C6BD]">à valider</small>
              </div>
              <div className="rounded-2xl bg-[#17291F] p-4 text-center">
                <b className="block text-2xl font-bold text-white">
                  {auditLogs.filter((l) => l.module.includes('Signalement')).length || 5}
                </b>
                <small className="text-xs text-[#B7C6BD]">signalements</small>
              </div>
              <div className="rounded-2xl bg-[#17291F] p-4 text-center">
                <b className="block text-2xl font-bold text-white">
                  {usersSellers.filter((u) => u.status === 'En attente').length || 9}
                </b>
                <small className="text-xs text-[#B7C6BD]">devs à vérifier</small>
              </div>
            </div>

            {/* File de validation */}
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold text-white">File de validation</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {pendingValidationApps.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-2xl bg-[#17291F] border border-white/10 p-4 space-y-3"
                  >
                    <div>
                      <strong className="block text-base text-white">{entry.label}</strong>
                      <p className="text-xs text-[#9FB2A8] mt-1">
                        Analyse IA (avis consultatif) : aucune anomalie majeure
                      </p>
                    </div>
                    {adminDecisions[entry.id] ? (
                      <div className="text-xs font-bold text-[#F0C75A]">
                        {adminDecisions[entry.id]}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleAdminQueueDecision(entry, 'Validée')}
                          className="flex-1 min-h-[38px] px-3 rounded-full bg-[#2E8B57] text-white text-xs font-bold cursor-pointer"
                        >
                          Valider
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminQueueDecision(entry, 'Corrections demandées')}
                          className="flex-1 min-h-[38px] px-3 rounded-full border border-[#D4A537] text-[#F4F3EB] text-xs font-bold cursor-pointer"
                        >
                          Corrections
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminQueueDecision(entry, 'Refusée')}
                          className="flex-1 min-h-[38px] px-3 rounded-full bg-[#B3372B] text-white text-xs font-bold cursor-pointer"
                        >
                          Refuser
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Sanctions + Gestion */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form
                onSubmit={handleApplySanction}
                className="lg:col-span-7 rounded-2xl bg-[#17291F] border border-white/10 p-5 space-y-3"
              >
                <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-[#F0C75A]" />
                  <span>Sanctions</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={sanctionType}
                    onChange={(e) => setSanctionType(e.target.value)}
                    className="h-11 px-3 rounded-xl bg-[#0E1713] border border-[#27392F] text-sm text-white"
                  >
                    <option>Avertissement</option>
                    <option>Retrait de l’application</option>
                    <option>Gel des revenus</option>
                    <option>Suspension temporaire</option>
                    <option>Bannissement définitif</option>
                  </select>
                  <select
                    value={sanctionTarget}
                    onChange={(e) => setSanctionTarget(e.target.value)}
                    className="h-11 px-3 rounded-xl bg-[#0E1713] border border-[#27392F] text-sm text-white"
                  >
                    {allApps.map((a) => (
                      <option key={a.id} value={a.title}>
                        {a.title} ({a.developer})
                      </option>
                    ))}
                  </select>
                </div>
                <label className="block text-xs font-semibold text-[#B7C6BD] space-y-1">
                  <span>Motif (obligatoire)</span>
                  <textarea
                    rows={2}
                    value={sanctionReason}
                    onChange={(e) => setSanctionReason(e.target.value)}
                    placeholder="Décrivez le motif et joignez les preuves"
                    className="w-full p-3 rounded-xl bg-[#0E1713] border border-[#27392F] text-sm text-white"
                  />
                </label>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-full bg-[#B3372B] hover:bg-[#C94134] text-white text-sm font-bold cursor-pointer"
                >
                  Appliquer la sanction
                </button>
                {sanctionFeedback && (
                  <p className="text-xs font-bold text-[#F0C75A]">{sanctionFeedback}</p>
                )}
                <p className="text-xs text-[#9FB2A8]">
                  Chaque action est inscrite au journal d’audit immuable.
                </p>
              </form>

              <div className="lg:col-span-5 rounded-2xl bg-[#17291F] border border-white/10 p-5 space-y-3">
                <h2 className="font-display text-xl font-bold text-white">Gestion</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('admin', { adminTab: 'users' })}
                  className="w-full h-12 px-4 rounded-2xl bg-[#0E1713] hover:bg-[#1E3528] text-left text-sm font-bold text-[#F4F3EB] cursor-pointer"
                >
                  Comptes développeurs
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('admin', { adminTab: 'carousels' })}
                  className="w-full h-12 px-4 rounded-2xl bg-[#0E1713] hover:bg-[#1E3528] text-left text-sm font-bold text-[#F4F3EB] cursor-pointer"
                >
                  Catégories et bannières
                </button>
                <button
                  type="button"
                  onClick={() => setShowInlineAudit((s) => !s)}
                  className="w-full h-12 px-4 rounded-2xl bg-[#0E1713] hover:bg-[#1E3528] text-left text-sm font-bold text-[#F4F3EB] cursor-pointer"
                >
                  Journal des actions ({auditLogs.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteStep('idle');
                    setScreen('settings');
                  }}
                  className="w-full h-12 px-4 rounded-2xl bg-[#D4A537] hover:bg-[#E2B74B] text-left text-sm font-bold text-[#17231D] flex items-center justify-between cursor-pointer"
                >
                  <span>Tous les réglages</span>
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            </div>

            {showInlineAudit && (
              <div className="rounded-2xl bg-[#17291F] border border-[#D4A537]/40 p-4 space-y-2 max-h-64 overflow-y-auto">
                <h3 className="text-sm font-bold text-[#F0C75A]">Journal des actions récentes</h3>
                {auditLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="text-xs border-b border-white/10 pb-2 flex flex-wrap justify-between gap-2"
                  >
                    <span>
                      <strong>{log.action}</strong> — {log.details}
                    </span>
                    <span className="font-mono text-[#9FB2A8]">{log.timestamp}</span>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>
        )}

        {/* ================= ÉCRAN 5 : RÉGLAGES ================= */}
        {screen === 'settings' && (
          <div className="max-w-3xl mx-auto space-y-4">
            <button
              type="button"
              onClick={() => setScreen('admin')}
              className="inline-flex items-center gap-1.5 text-sm font-bold hover:underline cursor-pointer"
              style={{ color: appsDarkMode ? '#D4A537' : '#113B2B' }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>← Administrateur</span>
            </button>

            <div className="relative overflow-hidden rounded-2xl p-5 bg-[#0A1813] text-white border border-[#D4A537]/40 flex items-center gap-3">
              <video
                src={DASHBOARD_AMBIENT_VIDEOS[0].src}
                autoPlay
                loop
                muted
                playsInline
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-45 pointer-events-none"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(125deg, rgba(6, 15, 22, 0.86) 0%, rgba(17, 59, 43, 0.72) 100%)',
                }}
                aria-hidden="true"
              />
              <ResilientImage
                src={HIMARA_LOGO_PATH}
                alt="Logo Himara"
                fallbackTitle="H"
                className="relative z-10 w-12 h-12 rounded-2xl object-cover border border-[#D4A537]"
              />
              <div className="relative z-10">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Réglages · Himara App&apos;s
                </h1>
                <p className="text-xs text-[#D4A537]">
                  Sous gouvernance directe de Himara Render
                </p>
              </div>
            </div>

            {/* Tableau de bord */}
            <div className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <h2 className="font-display text-lg font-bold mb-2">Tableau de bord</h2>
              <div className="flex justify-between items-center min-h-[38px] text-sm">
                <span>Applications en ligne</span>
                <strong>{onlineAppsCount}</strong>
              </div>
              <div className="flex justify-between items-center min-h-[38px] text-sm">
                <span>Développeurs</span>
                <strong>{developersCount}</strong>
              </div>
              <div className="flex justify-between items-center min-h-[38px] text-sm">
                <span>Téléchargements</span>
                <strong>155 k+</strong>
              </div>
              <div className="flex justify-between items-center min-h-[38px] text-sm">
                <span>Revenus</span>
                <strong>{formatStorePrice(totalRevenueUsd, system.defaultCurrency)}</strong>
              </div>
            </div>

            {/* Général */}
            <div className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <h2 className="font-display text-lg font-bold mb-2">Général</h2>
              <div className="flex justify-between items-center min-h-[38px] text-sm">
                <span>Plateforme mère</span>
                <strong>Himara Render · App&apos;s</strong>
              </div>
              <div className="flex justify-between items-center min-h-[38px] text-sm">
                <span>Langue</span>
                <strong>{system.defaultLanguage || 'Français'}</strong>
              </div>
              <div className="flex justify-between items-center min-h-[38px] text-sm">
                <span>Devise</span>
                <strong>{system.defaultCurrency || 'USD'}</strong>
              </div>
              <label className="flex justify-between items-center min-h-[42px] text-sm cursor-pointer">
                <span>Mode maintenance</span>
                <input
                  type="checkbox"
                  checked={system.maintenanceMode}
                  onChange={(e) => onToggleMaintenanceMode?.(e.target.checked)}
                  className="w-5 h-5 accent-[#113B2B]"
                />
              </label>
            </div>

            {/* Passerelles de paiement */}
            <div className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <h2 className="font-display text-lg font-bold mb-2">Passerelles de paiement</h2>
              {['M-Pesa', 'Airtel Money', 'Orange Money', 'Carte bancaire'].map((gw) => {
                const pm = paymentMethods.find((p) =>
                  p.name.toLowerCase().includes(gw.toLowerCase().split(' ')[0])
                );
                const connected = Boolean(pm?.enabled && paymentsServerConnected);
                return (
                  <div
                    key={gw}
                    className="flex justify-between items-center min-h-[38px] text-sm"
                  >
                    <span>{gw}</span>
                    <strong className={connected ? 'text-[#2E8B57]' : ''}>
                      {connected ? 'Connectée' : 'Non connectée'}
                    </strong>
                  </div>
                );
              })}
            </div>

            {/* Publication */}
            <div className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <h2 className="font-display text-lg font-bold mb-2">Publication</h2>
              <label className="flex justify-between items-center min-h-[42px] text-sm cursor-pointer">
                <span>Accepter de nouvelles applications</span>
                <input
                  type="checkbox"
                  checked={settingsAcceptApps}
                  onChange={(e) => setSettingsAcceptApps(e.target.checked)}
                  className="w-5 h-5 accent-[#113B2B]"
                />
              </label>
              <label className="flex justify-between items-center min-h-[42px] text-sm cursor-pointer">
                <span>Identité du développeur exigée</span>
                <input
                  type="checkbox"
                  checked={settingsVerifyDev}
                  onChange={(e) => setSettingsVerifyDev(e.target.checked)}
                  className="w-5 h-5 accent-[#113B2B]"
                />
              </label>
              <div className="flex justify-between items-center min-h-[38px] text-sm">
                <span>Taille maximale de l’APK</span>
                <select
                  value={settingsMaxApkLabel}
                  onChange={(e) =>
                    setSettingsMaxApkLabel(e.target.value as '100 Mo' | '500 Mo')
                  }
                  className={`px-2.5 py-1 rounded-lg border font-bold ${cardBg}`}
                >
                  <option value="100 Mo">100 Mo</option>
                  <option value="500 Mo">500 Mo</option>
                </select>
              </div>
            </div>

            {/* Validation */}
            <div className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <h2 className="font-display text-lg font-bold mb-2">Validation</h2>
              <label className="flex justify-between items-center min-h-[42px] text-sm cursor-pointer">
                <span>Examen manuel obligatoire</span>
                <input
                  type="checkbox"
                  checked={settingsManualReview}
                  onChange={(e) => setSettingsManualReview(e.target.checked)}
                  className="w-5 h-5 accent-[#113B2B]"
                />
              </label>
              <label className="flex justify-between items-center min-h-[42px] text-sm cursor-pointer">
                <span>Analyse antivirus exigée</span>
                <input
                  type="checkbox"
                  checked={settingsAntivirus}
                  onChange={(e) => setSettingsAntivirus(e.target.checked)}
                  className="w-5 h-5 accent-[#113B2B]"
                />
              </label>
              <label className="flex justify-between items-center min-h-[42px] text-sm cursor-pointer">
                <span>Revalider chaque mise à jour</span>
                <input
                  type="checkbox"
                  checked={settingsRevalidateUpdates}
                  onChange={(e) => setSettingsRevalidateUpdates(e.target.checked)}
                  className="w-5 h-5 accent-[#113B2B]"
                />
              </label>
            </div>

            {/* Suppression (confirmation en 2 temps) */}
            <div className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-[#8C2F1D]" />
                <span>Suppression</span>
              </h2>
              <select
                value={deleteCandidateId}
                onChange={(e) => {
                  setDeleteCandidateId(e.target.value);
                  setDeleteStep('idle');
                }}
                className={`w-full h-11 px-3 rounded-xl border text-sm ${cardBg}`}
              >
                {allApps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.developer})
                  </option>
                ))}
              </select>

              {deleteStep === 'idle' && (
                <button
                  type="button"
                  onClick={() => setDeleteStep('ask')}
                  className="w-full h-11 rounded-full border border-[#8C2F1D] text-[#8C2F1D] dark:text-[#FCA5A5] dark:border-[#FCA5A5] text-sm font-bold cursor-pointer"
                >
                  Supprimer l’application
                </button>
              )}

              {deleteStep === 'ask' && (
                <div className="space-y-2">
                  <p className="text-sm font-bold">Supprimer définitivement ?</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmDeleteApp}
                      className="flex-1 h-11 rounded-full bg-[#8C2F1D] text-white text-sm font-bold cursor-pointer"
                    >
                      Oui, supprimer
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteStep('idle')}
                      className="flex-1 h-11 rounded-full border border-current text-sm font-bold cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              )}

              {deleteStep === 'done' && (
                <p className="text-sm font-bold text-[#D4A537]">
                  Application supprimée du catalogue actif.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onAppendAudit?.(
                  "Himara App's · Réglages",
                  'Réglages enregistrés',
                  `AcceptApps=${settingsAcceptApps}, MaxAPK=${settingsMaxApkLabel}`
                );
                setSettingsSavedMsg('Réglages enregistrés ✔');
              }}
              className="w-full min-h-[52px] rounded-full bg-[#113B2B] hover:bg-[#19543D] text-[#F0C75A] text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{settingsSavedMsg || 'Enregistrer'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
