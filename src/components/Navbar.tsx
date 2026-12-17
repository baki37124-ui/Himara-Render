import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  Download,
  Globe,
  Headphones,
  Home,
  Layers,
  Link2,
  Lock,
  Mail,
  Menu,
  PlusCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { getHimaraDictionary, resolveLangCode } from '../i18n';
import {
  evaluateDomainInput,
  RENDER_SUPPORTED_EXTENSIONS,
  type DomainSyntaxEvaluation,
} from '../data/himaraRenderData';
import { OFFICIAL_BOUTIQUE_URL } from '../data/globalLanguagesAndCountries';
import { BRANCH_REGULATION_SPECS } from '../data/himaraLegalCharter';
import type { KwitiTargetRoute } from '../data/mrKwitiPrompts';
import type {
  BranchDefinition,
  DesignConfig,
  PageRoute,
  RenderInfrastructureConfig,
  StoreItem,
  SystemConfig,
} from '../types/himara';
import { HIMARA_LOGO_PATH } from '../data/himaraInitialData';
import { formatStorePrice } from '../utils/formatPrice';
import { copyTextSafely, getLiveBoutiqueUrl } from '../utils/himaraHelpers';
import { ResilientImage } from './ResilientImage';

interface NavbarProps {
  activeRoute: PageRoute;
  activeBranchId: string;
  surfaceMode?: 'render' | 'boutique';
  branches: BranchDefinition[];
  items?: StoreItem[];
  onNavigate: (
    route: PageRoute,
    opts?: {
      branchId?: string;
      itemId?: string;
      jobsTab?: 'browse' | 'publish' | 'apply';
      adminTab?: string;
    }
  ) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cartCount: number;
  currentRole: string;
  system: SystemConfig;
  design: DesignConfig;
  renderInfraConfig?: RenderInfrastructureConfig | null;
  domainQuery?: string;
  onDomainSearchSubmit?: (domainQuery: string) => void;
  onOpenKwitiAgent?: (targetRoute: KwitiTargetRoute) => void;
  appEnv?: string;
  language?: string;
  enabledLanguages?: SystemConfig['enabledLanguages'];
  onChangeLanguage?: (language: SystemConfig['defaultLanguage']) => void;
  canInstallPwa?: boolean;
  isIosPwa?: boolean;
  onInstallPwa?: () => void;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
}

export function Navbar({
  activeRoute,
  items = [],
  onNavigate,
  searchQuery,
  onSearchChange,
  cartCount,
  currentRole,
  system,
  design,
  renderInfraConfig = null,
  domainQuery = '',
  onDomainSearchSubmit,
  onOpenKwitiAgent,
  appEnv = 'production',
  language,
  enabledLanguages,
  onChangeLanguage,
  canInstallPwa = false,
  isIosPwa = false,
  onInstallPwa,
  unreadNotificationsCount = 0,
  onOpenNotifications,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [menuHubOpen, setMenuHubOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [copiedBranchKey, setCopiedBranchKey] = useState<string | null>(null);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  const [menuDomainInput, setMenuDomainInput] = useState(domainQuery);
  const [menuSelectedExt, setMenuSelectedExt] = useState('.com');
  const [menuDomainEval, setMenuDomainEval] = useState<DomainSyntaxEvaluation | null>(() =>
    domainQuery ? evaluateDomainInput(domainQuery, '.com') : null
  );

  const isAdminSession = currentRole === 'Administrateur';
  const animateSmooth = design.smoothAnimations !== false;
  const liveOrigin = getLiveBoutiqueUrl(OFFICIAL_BOUTIQUE_URL).replace(/\/$/, '');
  const activeLanguage = language || system.defaultLanguage || 'Français';
  const langCode = resolveLangCode(activeLanguage);
  const dict = getHimaraDictionary(activeLanguage);
  const langsConfig = enabledLanguages ?? system.enabledLanguages;
  const isLangEnabled = (code: 'fr' | 'en' | 'zh') => {
    if (!langsConfig) return true;
    if (Array.isArray(langsConfig)) {
      if (code === 'fr') return langsConfig.includes('Français') || langsConfig.includes('fr');
      if (code === 'en') return langsConfig.includes('English') || langsConfig.includes('en');
      return langsConfig.includes('中文 (Chinois)') || langsConfig.includes('zh');
    }
    return langsConfig[code] !== false;
  };

  const activeExtensionsList =
    renderInfraConfig?.activeExtensions && renderInfraConfig.activeExtensions.length > 0
      ? renderInfraConfig.activeExtensions
      : RENDER_SUPPORTED_EXTENSIONS.map((e) => e.tld);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const instantMatches =
    trimmedQuery.length > 0
      ? items
          .filter(
            (it) =>
              (!it.status || it.status === 'Publié') &&
              (it.title.toLowerCase().includes(trimmedQuery) ||
                (it.subtitle ?? '').toLowerCase().includes(trimmedQuery) ||
                it.category.toLowerCase().includes(trimmedQuery) ||
                it.creator.toLowerCase().includes(trimmedQuery) ||
                it.country.toLowerCase().includes(trimmedQuery) ||
                it.sha256OrIsbn.toLowerCase().includes(trimmedQuery))
          )
          .slice(0, 6)
      : [];

  const isPublishRoute =
    activeRoute === 'publish-select' ||
    activeRoute === 'publish-app' ||
    activeRoute === 'publish-kiosque' ||
    activeRoute === 'publish-event' ||
    activeRoute === 'publish-custom';

  const navigateAndClose = (
    route: PageRoute,
    opts?: {
      branchId?: string;
      itemId?: string;
      jobsTab?: 'browse' | 'publish' | 'apply';
      adminTab?: string;
    }
  ) => {
    setMobileMenuOpen(false);
    setMenuHubOpen(false);
    setSearchFocused(false);
    onNavigate(route, opts);
  };

  const scrollToSection = (targetRoute: PageRoute, elementId: string) => {
    setMobileMenuOpen(false);
    setMenuHubOpen(false);
    if (activeRoute !== targetRoute) {
      onNavigate(targetRoute);
      window.setTimeout(() => {
        document
          .getElementById(elementId)
          ?.scrollIntoView({ behavior: animateSmooth ? 'smooth' : 'auto', block: 'start' });
      }, 120);
      return;
    }
    document
      .getElementById(elementId)
      ?.scrollIntoView({ behavior: animateSmooth ? 'smooth' : 'auto', block: 'start' });
  };

  const handleMenuDomainSearch = (e: FormEvent) => {
    e.preventDefault();
    const res = evaluateDomainInput(menuDomainInput, menuSelectedExt);
    setMenuDomainEval(res);
    if (res.valid && onDomainSearchSubmit) {
      onDomainSearchSubmit(res.normalized);
    }
  };

  const handleMenuExtClick = (ext: string) => {
    setMenuSelectedExt(ext);
    if (menuDomainInput.trim()) {
      const baseOnly = menuDomainInput.trim().split('.')[0];
      const next = `${baseOnly}${ext}`;
      setMenuDomainInput(next);
      const res = evaluateDomainInput(next, ext);
      setMenuDomainEval(res);
      if (res.valid && onDomainSearchSubmit) {
        onDomainSearchSubmit(res.normalized);
      }
    }
  };

  const handleCopyBranchUrl = async (key: string, hashPath: string) => {
    const ok = await copyTextSafely(`${liveOrigin}/${hashPath}`);
    if (ok) {
      setCopiedBranchKey(key);
      window.setTimeout(() => setCopiedBranchKey(null), 2000);
    }
  };

  const renderMenuLinks: {
    label: string;
    route: PageRoute;
    xlOnly?: boolean;
    branchHighlight?: boolean;
  }[] = [
    { label: 'Domaines', route: 'render-domains' },
    { label: 'E-mail', route: 'render-email', xlOnly: true },
    { label: 'Sites', route: 'render-sites' },
    { label: 'Hébergement', route: 'render-hosting', xlOnly: true },
    { label: 'Sécurité', route: 'render-security', xlOnly: true },
    { label: 'Tarifs', route: 'render-pricing', xlOnly: true },
    { label: dict.nav.apps, route: 'render-apps', branchHighlight: true },
    { label: dict.nav.kiosque, route: 'kiosque-branch', branchHighlight: true },
    { label: dict.nav.evenement, route: 'event-branch', branchHighlight: true },
    { label: dict.nav.emplois, route: 'jobs', branchHighlight: true },
  ];

  const accountButtonLabel = isAdminSession
    ? 'Console Admin'
    : currentRole !== 'Visiteur'
      ? dict.nav.account
      : dict.nav.login;

  const branchCards = [
    {
      key: 'apps',
      label: "Himara App's",
      hashPath: BRANCH_REGULATION_SPECS.app.hashPath,
      route: 'render-apps' as PageRoute,
      icon: Smartphone,
    },
    {
      key: 'kiosque',
      label: 'Himara Kiosque',
      hashPath: BRANCH_REGULATION_SPECS.kiosque.hashPath,
      route: 'kiosque-branch' as PageRoute,
      icon: BookOpen,
    },
    {
      key: 'evenement',
      label: 'Himara Événement',
      hashPath: BRANCH_REGULATION_SPECS.evenement.hashPath,
      route: 'event-branch' as PageRoute,
      icon: Calendar,
    },
    {
      key: 'emplois',
      label: 'Himara Emplois',
      hashPath: BRANCH_REGULATION_SPECS.emplois.hashPath,
      route: 'jobs' as PageRoute,
      icon: Briefcase,
    },
  ];

  return (
    <>
      {appEnv === 'test' && (
        <div
          role="status"
          className="bg-amber-500 text-[#070914] text-[11px] font-bold px-4 py-1.5 text-center border-b border-black/15"
        >
          {dict.banners.testMode}
        </div>
      )}
      <header className="sticky top-0 z-40 bg-[#060916]/94 backdrop-blur-md text-[#F4F6FC] border-b border-[#D4A537]/25">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 lg:gap-4">
          {/* Zone 1 : Identité Himara Render */}
          <button
            type="button"
            onClick={() => navigateAndClose('render-home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537] rounded-md"
          >
            <ResilientImage
              src={HIMARA_LOGO_PATH}
              alt="Logo Himara Render"
              fallbackTitle="H"
              className="w-8 h-8 rounded-full object-cover border border-[#D4A537]/75 shrink-0"
            />
            <div className="text-left">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap block leading-tight">
                Himara Render
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium tracking-wide text-[#D4A537] block leading-tight">
                {dict.brand?.slogan || "l'Okapi du monde"}
              </span>
            </div>
          </button>

          {/* Zone 2 : Navigation principale unifiée */}
          <nav
            aria-label="Menu principal Himara Render"
            className="hidden lg:flex items-center gap-2.5 xl:gap-3.5 text-xs xl:text-[13px] font-medium min-w-0"
          >
            {renderMenuLinks.map((lnk) => {
              const active =
                activeRoute === lnk.route ||
                (lnk.route === 'render-apps' && activeRoute === 'app-branch');
              return (
                <button
                  key={lnk.route}
                  type="button"
                  onClick={() => navigateAndClose(lnk.route)}
                  className={`${lnk.xlOnly ? 'hidden xl:inline-flex' : 'inline-flex'} py-1.5 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537] ${
                    active
                      ? 'text-[#D4A537] border-[#D4A537] font-semibold'
                      : lnk.branchHighlight
                        ? 'text-[#F0C75A] border-transparent hover:text-white hover:border-[#D4A537]/60'
                        : 'text-[#DCE3F5] border-transparent hover:text-white hover:border-[#D4A537]/50'
                  }`}
                >
                  {lnk.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => navigateAndClose('publish-select')}
              className={`py-1.5 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                isPublishRoute
                  ? 'text-[#D4A537] border-[#D4A537] font-semibold'
                  : 'text-[#DCE3F5] border-transparent hover:text-white hover:border-[#D4A537]/50'
              }`}
            >
              {dict.nav.publish}
            </button>

            <button
              type="button"
              onClick={() => setMenuHubOpen((v) => !v)}
              aria-expanded={menuHubOpen}
              className={`inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                menuHubOpen
                  ? 'bg-[#121936] border-[#D4A537] text-[#D4A537]'
                  : 'bg-[#0C1126] border-white/15 text-white hover:border-[#D4A537]/60'
              }`}
            >
              <span>Menu &amp; Outils</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${menuHubOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </nav>

          {/* Zone 3 : Langue, Installer PWA, Panier & Connexion */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {onChangeLanguage && (
              <div
                className="hidden md:inline-flex items-center rounded-lg border border-white/15 bg-[#0C1126] p-0.5 text-[11px] font-bold"
                aria-label="Sélecteur rapide de langue"
              >
                {isLangEnabled('fr') && (
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('Français')}
                    className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                      langCode === 'fr' ? 'bg-[#D4A537] text-[#070914]' : 'text-[#DCE3F5] hover:text-white'
                    }`}
                  >
                    FR
                  </button>
                )}
                {isLangEnabled('en') && (
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('Anglais')}
                    className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                      langCode === 'en' ? 'bg-[#D4A537] text-[#070914]' : 'text-[#DCE3F5] hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                )}
                {isLangEnabled('zh') && (
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('Chinois')}
                    className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                      langCode === 'zh' ? 'bg-[#D4A537] text-[#070914]' : 'text-[#DCE3F5] hover:text-white'
                    }`}
                  >
                    ZH
                  </button>
                )}
              </div>
            )}

            {(canInstallPwa || isIosPwa) && (
              <button
                type="button"
                onClick={() => {
                  if (canInstallPwa && onInstallPwa) {
                    onInstallPwa();
                  } else if (isIosPwa) {
                    setIosGuideOpen(true);
                  }
                }}
                title="Installer l'application Himara Render"
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-lg border border-[#D4A537]/40 bg-[#121936] hover:bg-[#19234B] text-[#F0C75A] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">{dict.pwa.installButton}</span>
              </button>
            )}

            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="Centre de notifications"
                title="Centre de notifications"
                className="relative inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border border-white/15 bg-[#0C1126] text-[#F4F6FC] hover:border-[#D4A537]/60 cursor-pointer shrink-0"
              >
                <Bell className="w-4 h-4 text-[#D4A537]" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#D4A537] text-[#070914] text-[10px] font-bold flex items-center justify-center">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => navigateAndClose('cart')}
              aria-label={`${dict.nav.cart} (${cartCount})`}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 sm:px-3.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537] ${
                activeRoute === 'cart'
                  ? 'border-[#D4A537] bg-[#121936] text-[#D4A537]'
                  : 'border-white/15 bg-[#0C1126] text-[#F4F6FC] hover:border-[#D4A537]/60'
              }`}
            >
              <ShoppingBag className="w-4 h-4 text-[#D4A537] shrink-0" />
              <span className="hidden sm:inline">{dict.nav.cart}</span>
              <span className="font-mono text-xs tabular-nums text-[#D4A537]">
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateAndClose(isAdminSession ? 'admin' : 'account')}
              className="inline-flex items-center justify-center min-h-[40px] px-3.5 sm:px-4 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {accountButtonLabel}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Ouvrir le menu Himara Render"
              className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-white/15 text-white hover:bg-[#121936] cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Panneau Menu & Outils complet intégré */}
        {menuHubOpen && (
          <div className="hidden lg:block border-t border-[#D4A537]/25 bg-[#070B1A]/98 backdrop-blur-xl shadow-2xl">
            <div className="max-w-[1380px] mx-auto px-6 lg:px-8 py-6 space-y-5">
              {/* Ligne souveraineté + actions admin */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10 text-xs">
                <div className="flex items-center gap-2.5 text-[#DCE3F5] max-w-2xl">
                  <ShieldCheck className="w-4 h-4 text-[#D4A537] shrink-0" />
                  <span className="truncate">
                    {isAdminSession
                      ? 'Compte Administrateur Souverain actif · Contrôle absolu sur Himara Render et ses 4 branches'
                      : renderInfraConfig?.announcementBanner ||
                        "Infrastructure souveraine Himara Render · App's, Kiosque, Événement & Emplois sous contrôle permanent"}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigateAndClose('account')}
                    className="min-h-[34px] px-3 rounded-lg border border-white/15 hover:border-[#D4A537] text-white text-xs font-medium cursor-pointer"
                  >
                    Espace client
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateAndClose('faq')}
                    className="min-h-[34px] px-3 rounded-lg border border-white/15 hover:border-[#D4A537] text-[#B8C2E0] hover:text-white text-xs cursor-pointer"
                  >
                    {dict.nav.faq}
                  </button>
                  {isAdminSession && (
                    <>
                      <button
                        type="button"
                        onClick={() => navigateAndClose('admin', { adminTab: 'manual-control' })}
                        className="min-h-[34px] px-3.5 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Manuelle de réglage général</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateAndClose('admin')}
                        className="min-h-[34px] px-3.5 rounded-lg border border-[#D4A537]/60 text-[#D4A537] hover:bg-[#D4A537]/10 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Console Souveraine Admin</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => navigateAndClose('status')}
                    className="min-h-[34px] px-3 rounded-lg border border-white/15 hover:border-[#D4A537] text-[#B8C2E0] hover:text-white text-xs cursor-pointer"
                  >
                    Statut 24/7
                  </button>
                </div>
              </div>

              {/* Grille 3 colonnes */}
              <div className="grid grid-cols-12 gap-6 items-start">
                {/* Colonne 1 : Recherche catalogue + Domaine */}
                <div className="col-span-5 rounded-xl bg-[#0B1024] border border-white/10 p-4 space-y-4">
                  {/* Recherche catalogue instantanée */}
                  {system.showHeaderSearch !== false && (
                    <div className="space-y-2 pb-3 border-b border-white/10 relative">
                      <span className="text-xs font-semibold text-[#D4A537] block">
                        Recherche rapide dans toutes les branches
                      </span>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#D4A537] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={searchQuery}
                          onFocus={() => setSearchFocused(true)}
                          onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                          onChange={(e) => {
                            onSearchChange(e.target.value);
                            setSearchFocused(true);
                          }}
                          placeholder="Rechercher apps, livres (NDOTO), événements, pays…"
                          className="w-full h-9 pl-8 pr-8 rounded-lg bg-[#060916] text-white placeholder:text-[#7D88A8] border border-white/15 focus:outline-none focus:ring-2 focus:ring-[#D4A537] text-xs"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => onSearchChange('')}
                            aria-label="Effacer la recherche"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9AA6C8] hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {searchFocused && trimmedQuery.length > 0 && (
                        <div className="rounded-lg bg-[#060916] border border-[#D4A537]/50 divide-y divide-white/10 max-h-48 overflow-y-auto">
                          {instantMatches.length === 0 ? (
                            <div className="p-2.5 text-xs text-[#9AA6C8]">
                              Aucun article trouvé pour « {searchQuery} ».
                            </div>
                          ) : (
                            instantMatches.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onMouseDown={() =>
                                  navigateAndClose('product-detail', { itemId: item.id })
                                }
                                className="w-full px-3 py-2 text-left hover:bg-[#121936] flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-white truncate">
                                    {item.title}
                                  </div>
                                  <div className="text-[11px] text-[#9AA6C8] truncate">
                                    {item.branch} · {item.category}
                                  </div>
                                </div>
                                <span className="font-mono text-xs font-bold text-[#D4A537] shrink-0">
                                  {formatStorePrice(item.priceUsd, system.defaultCurrency)}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#D4A537]">
                        Recherche de domaine &amp; Simulateur
                      </span>
                      <span className="text-[11px] text-[#9AA6C8]">
                        {renderInfraConfig?.phaseMode === 'phase2_resellerclub'
                          ? 'Phase 2 ResellerClub'
                          : 'Phase 1 Administrateur'}
                      </span>
                    </div>
                    <form onSubmit={handleMenuDomainSearch} className="flex gap-2">
                      <div className="relative flex-1">
                        <Globe className="w-3.5 h-3.5 text-[#D4A537] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={menuDomainInput}
                          onChange={(e) => setMenuDomainInput(e.target.value)}
                          placeholder="Ex : atelier-kivu ou maison.com"
                          className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#060916] text-white placeholder:text-[#7D88A8] border border-white/15 focus:outline-none focus:ring-2 focus:ring-[#D4A537] text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="h-9 px-3.5 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#070914] text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Vérifier
                      </button>
                    </form>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeExtensionsList.map((ext) => (
                        <button
                          key={ext}
                          type="button"
                          onClick={() => handleMenuExtClick(ext)}
                          className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                            menuSelectedExt === ext
                              ? 'bg-[#D4A537] text-[#070914] font-bold'
                              : 'bg-[#121833] text-[#DCE3F5] border border-white/10 hover:border-[#D4A537]/50'
                          }`}
                        >
                          {ext}
                        </button>
                      ))}
                    </div>
                    {menuDomainEval && (
                      <div className="rounded-lg bg-[#060916] border border-[#D4A537]/40 p-2.5 text-xs">
                        {!menuDomainEval.valid ? (
                          <p className="text-red-300">{menuDomainEval.errorMessage}</p>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-[#D4A537]">
                              {menuDomainEval.normalized}
                            </span>
                            <button
                              type="button"
                              onClick={() => navigateAndClose('render-domains')}
                              className="text-white hover:text-[#D4A537] inline-flex items-center gap-1 font-semibold cursor-pointer"
                            >
                              <span>Configurer</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Colonne 2 : Branches Himara Render avec liens directs + Sections */}
                <div className="col-span-4 space-y-2.5">
                  <span className="text-xs font-semibold text-[#D4A537] block">
                    Branches officielles &amp; Liens directs
                  </span>
                  <div className="grid grid-cols-1 gap-1.5 text-xs">
                    {branchCards.map((br) => {
                      const Icon = br.icon;
                      return (
                        <div
                          key={br.key}
                          className="flex items-center justify-between gap-2 rounded-lg bg-[#0B1024] border border-white/10 hover:border-[#D4A537]/50 px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => navigateAndClose(br.route)}
                            className="flex items-center gap-2 text-left text-white hover:text-[#D4A537] font-semibold flex-1 min-w-0 cursor-pointer"
                          >
                            <Icon className="w-3.5 h-3.5 text-[#D4A537] shrink-0" />
                            <span className="truncate">{br.label}</span>
                            <Link2 className="w-3 h-3 text-[#9AA6C8] shrink-0" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopyBranchUrl(br.key, br.hashPath)}
                            title={`Copier le lien ${br.label}`}
                            aria-label={`Copier le lien ${br.label}`}
                            className="p-1.5 rounded bg-[#131A38] hover:bg-[#1E2955] text-[#D4A537] cursor-pointer shrink-0"
                          >
                            {copiedBranchKey === br.key ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => navigateAndClose('render-email')}
                        className="text-left px-2.5 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-white cursor-pointer"
                      >
                        E-mails pro
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateAndClose('render-hosting')}
                        className="text-left px-2.5 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-white cursor-pointer"
                      >
                        Hébergement SSL
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateAndClose('render-security')}
                        className="text-left px-2.5 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-white cursor-pointer"
                      >
                        Sécurité
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateAndClose('render-pricing')}
                        className="text-left px-2.5 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-white cursor-pointer"
                      >
                        Tarifs &amp; Phase 1
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollToSection('render-home', 'mweputite-vvip-promax')}
                        className="text-left px-2.5 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-[#F0C75A] cursor-pointer"
                      >
                        Mweputite VVIP
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateAndClose('seller-space')}
                        className="text-left px-2.5 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-white cursor-pointer"
                      >
                        Vitrines partenaires
                      </button>
                    </div>
                  </div>
                </div>

                {/* Colonne 3 : IA Haute Performance & Aide */}
                <div className="col-span-3 space-y-2.5">
                  <span className="text-xs font-semibold text-[#D4A537] flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5" />
                    <span>IA haute performance &amp; Support</span>
                  </span>
                  <div className="grid grid-cols-1 gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuHubOpen(false);
                        if (onOpenKwitiAgent) onOpenKwitiAgent('innovation');
                        else onNavigate('help-center');
                      }}
                      className="text-left px-3 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-white inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#D4A537] shrink-0" />
                      <span>Mr Kwiti Innovation (Architecture &amp; Domaines)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuHubOpen(false);
                        if (onOpenKwitiAgent) onOpenKwitiAgent('support');
                        else onNavigate('help-center');
                      }}
                      className="text-left px-3 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-white inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5 text-[#D4A537] shrink-0" />
                      <span>Assistance &amp; King / Wonder / Boss</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuHubOpen(false);
                        if (onOpenKwitiAgent) onOpenKwitiAgent('messagerie');
                        else onNavigate('help-center');
                      }}
                      className="text-left px-3 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-white inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#D4A537] shrink-0" />
                      <span>Messagerie directe Admin</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateAndClose('developer-space')}
                      className="text-left px-3 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-white cursor-pointer"
                    >
                      Espace développeur (SHA-256)
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateAndClose('help-center')}
                      className="text-left px-3 py-2 rounded-lg bg-[#0B1024] hover:bg-[#131A38] border border-white/10 text-[#B8C2E0] hover:text-white cursor-pointer"
                    >
                      Centre d&apos;aide &amp; Règlements PDF
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tiroir mobile complet */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#D4A537]/25 bg-[#060916] px-4 py-4 space-y-3 max-h-[82vh] overflow-y-auto">
            <form onSubmit={handleMenuDomainSearch} className="space-y-2 pb-2 border-b border-white/10">
              <span className="text-xs font-semibold text-[#D4A537] block">
                Rechercher un domaine
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={menuDomainInput}
                  onChange={(e) => setMenuDomainInput(e.target.value)}
                  placeholder="Ex : maison-lumiere.com"
                  className="flex-1 h-10 px-3 rounded-lg bg-[#0C1126] text-white text-xs border border-white/15 focus:outline-none focus:ring-2 focus:ring-[#D4A537]"
                />
                <button
                  type="submit"
                  className="h-10 px-3.5 rounded-lg bg-[#D4A537] text-[#070914] text-xs font-bold cursor-pointer"
                >
                  OK
                </button>
              </div>
              {menuDomainEval && (
                <div className="text-xs text-[#DCE3F5]">
                  {menuDomainEval.valid ? (
                    <button
                      type="button"
                      onClick={() => navigateAndClose('render-domains')}
                      className="text-[#D4A537] font-mono font-bold underline cursor-pointer"
                    >
                      Configurer {menuDomainEval.normalized}
                    </button>
                  ) : (
                    <span className="text-red-300">{menuDomainEval.errorMessage}</span>
                  )}
                </div>
              )}
            </form>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => navigateAndClose('render-home')}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold cursor-pointer ${
                  activeRoute === 'render-home'
                    ? 'bg-[#121936] text-[#D4A537]'
                    : 'text-white hover:bg-[#0E132B]'
                }`}
              >
                Accueil Himara Render (#render)
              </button>
              {branchCards.map((br) => (
                <div
                  key={br.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0C1126] border border-white/10"
                >
                  <button
                    type="button"
                    onClick={() => navigateAndClose(br.route)}
                    className="text-left text-sm font-semibold text-[#F0C75A] flex-1 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{br.label}</span>
                    <Link2 className="w-3.5 h-3.5 text-[#9AA6C8]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyBranchUrl(br.key, br.hashPath)}
                    title={`Copier le lien ${br.label}`}
                    aria-label={`Copier le lien ${br.label}`}
                    className="p-1.5 rounded bg-[#131A38] text-[#D4A537] cursor-pointer"
                  >
                    {copiedBranchKey === br.key ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
              {renderMenuLinks
                .filter((l) => !l.branchHighlight)
                .map((lnk) => (
                  <button
                    key={lnk.route}
                    type="button"
                    onClick={() => navigateAndClose(lnk.route)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                      activeRoute === lnk.route
                        ? 'bg-[#121936] text-[#D4A537]'
                        : 'text-[#DCE3F5] hover:bg-[#0E132B]'
                    }`}
                  >
                    {lnk.label}
                  </button>
                ))}
              <button
                type="button"
                onClick={() => navigateAndClose('publish-select')}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-[#D4A537] hover:bg-[#0E132B] cursor-pointer"
              >
                Publier sur Himara Render
              </button>
            </div>

            <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => navigateAndClose(isAdminSession ? 'admin' : 'account')}
                className="min-h-[44px] px-3 rounded-lg bg-[#D4A537] text-[#070914] text-sm font-semibold cursor-pointer"
              >
                {accountButtonLabel}
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose('cart')}
                className="min-h-[44px] px-3 rounded-lg border border-white/20 text-white text-sm font-medium cursor-pointer"
              >
                {dict.nav.cart} ({cartCount})
              </button>
            </div>
            {onChangeLanguage && (
              <div className="flex items-center gap-2 pt-1">
                {isLangEnabled('fr') && (
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('Français')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      langCode === 'fr' ? 'bg-[#D4A537] text-[#070914]' : 'bg-[#0C1126] text-white border border-white/15'
                    }`}
                  >
                    Français
                  </button>
                )}
                {isLangEnabled('en') && (
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('Anglais')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      langCode === 'en' ? 'bg-[#D4A537] text-[#070914]' : 'bg-[#0C1126] text-white border border-white/15'
                    }`}
                  >
                    English
                  </button>
                )}
                {isLangEnabled('zh') && (
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('Chinois')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      langCode === 'zh' ? 'bg-[#D4A537] text-[#070914]' : 'bg-[#0C1126] text-white border border-white/15'
                    }`}
                  >
                    中文
                  </button>
                )}
              </div>
            )}
            {(canInstallPwa || isIosPwa) && (
              <button
                type="button"
                onClick={() => {
                  if (canInstallPwa && onInstallPwa) onInstallPwa();
                  else setIosGuideOpen(true);
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg text-xs font-bold bg-[#121936] text-[#F0C75A] border border-[#D4A537]/40 inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{dict.pwa.installButton}</span>
              </button>
            )}
            {isAdminSession && (
              <>
                <button
                  type="button"
                  onClick={() => navigateAndClose('admin', { adminTab: 'manual-control' })}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-xs font-bold bg-[#D4A537] text-[#070914] inline-flex items-center gap-2 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>Manuelle de réglage général</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateAndClose('admin')}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#D4A537] hover:bg-[#0E132B] cursor-pointer"
                >
                  Console Souveraine Admin
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => navigateAndClose('status')}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#B8C2E0] hover:bg-[#0E132B] cursor-pointer"
            >
              Statut du service (24/7)
            </button>
          </div>
        )}
      </header>

      {iosGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div className="max-w-sm w-full rounded-xl bg-[#0B1024] border border-[#D4A537]/50 p-5 text-white space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#D4A537]">
                {dict.pwa.installButton}
              </h3>
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className="text-white/70 hover:text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#DCE3F5] leading-relaxed">{dict.pwa.iosGuide}</p>
            <button
              type="button"
              onClick={() => setIosGuideOpen(false)}
              className="w-full py-2 rounded-lg bg-[#D4A537] text-[#070914] text-xs font-bold cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}

      {/* Barre mobile inférieure unifiée Himara Render + ses 4 branches */}
      <nav
        aria-label="Navigation mobile Himara Render"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#060916]/95 backdrop-blur-md text-[#DCE3F5] border-t border-[#D4A537]/25 grid grid-cols-5"
      >
        {[
          { route: 'render-home' as PageRoute, label: 'Render', icon: Home },
          { route: 'render-apps' as PageRoute, label: "App's", icon: Smartphone },
          { route: 'kiosque-branch' as PageRoute, label: 'Kiosque', icon: BookOpen },
          { route: 'event-branch' as PageRoute, label: 'Événement', icon: Calendar },
          { route: 'jobs' as PageRoute, label: 'Emplois', icon: Briefcase },
        ].map((tab) => {
          const Icon = tab.icon;
          const active =
            activeRoute === tab.route ||
            (tab.route === 'render-apps' && activeRoute === 'app-branch');
          return (
            <button
              key={tab.route}
              type="button"
              onClick={() => navigateAndClose(tab.route)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[#D4A537]' : 'text-[#B8C2E0]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
