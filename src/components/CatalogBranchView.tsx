import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  ExternalLink,
  FileText,
  Link2,
  PlusCircle,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Star,
} from 'lucide-react';
import { DASHBOARD_AMBIENT_VIDEOS } from '../data/globalLanguagesAndCountries';
import { getBranchRegulationSpec } from '../data/himaraLegalCharter';
import heroBannerImg from '../assets/images/himara_render_hero_1797162873166.jpg';
import sitesStudioImg from '../assets/images/himara_render_sites_studio_1797162874259.jpg';
import type {
  BranchDefinition,
  BranchType,
  CarouselBlockConfig,
  DesignConfig,
  PageRoute,
  StoreItem,
  SystemConfig,
} from '../types/himara';
import {
  buildUniformBranchCarouselItems,
  getBranchCarouselSpecs,
} from '../utils/carouselHelpers';
import { formatStorePrice } from '../utils/formatPrice';
import { copyTextSafely, getLiveBoutiqueUrl, sanitizeExternalUrl } from '../utils/himaraHelpers';
import { downloadCompleteLegalPackPdf } from '../utils/himaraPdfGenerator';
import { ResilientImage } from './ResilientImage';
import {
  TableauActionsBar,
  type EmotionKey,
  type TableauReactionsMap,
  type UserEmotionsMap,
} from './TableauActionsBar';

function findBranchItemExternalUrl(item: StoreItem): string {
  if (!item.technicalSpecs) return '';
  for (const [k, v] of Object.entries(item.technicalSpecs)) {
    if (
      /url|lien|pwa|store|play|web|billet|stream|mirror|download|site/i.test(k) &&
      typeof v === 'string'
    ) {
      const safe = sanitizeExternalUrl(v);
      if (safe) return safe;
    }
  }
  return '';
}

interface CatalogBranchViewProps {
  branch: BranchType;
  branchDef?: BranchDefinition;
  carouselBlocks?: CarouselBlockConfig[];
  design?: DesignConfig;
  currency: SystemConfig['defaultCurrency'];
  items: StoreItem[];
  searchQuery: string;
  reactionsMap?: TableauReactionsMap;
  userEmotionsMap?: UserEmotionsMap;
  enableEmotions?: boolean;
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  onSearchChange: (q: string) => void;
  onNavigate: (
    route: PageRoute,
    opts?: { itemId?: string; branchId?: string; legalSlug?: string }
  ) => void;
  onAddToCart: (item: StoreItem) => void;
}

export function CatalogBranchView({
  branch,
  branchDef,
  carouselBlocks,
  design,
  currency,
  items,
  searchQuery,
  reactionsMap = {},
  userEmotionsMap = {},
  enableEmotions = true,
  onToggleEmotion,
  onSearchChange,
  onNavigate,
  onAddToCart,
}: CatalogBranchViewProps) {
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes');
  const [blockPages, setBlockPages] = useState<Record<string, number>>({});
  const [hoveredBlock, setHoveredBlock] = useState<string | null>(null);
  const [branchLinkCopied, setBranchLinkCopied] = useState(false);
  const [legalPdfBusy, setLegalPdfBusy] = useState(false);
  const [visibleFilteredCount, setVisibleFilteredCount] = useState(12);

  const primaryColor = design?.primaryHex || '#113B2B';
  const accentColor = design?.accentHex || '#D4A537';
  const cardRadius = design?.cornerStyle === 'sharp' ? 'rounded-md' : 'rounded-xl';
  const animateSmooth = design?.smoothAnimations !== false;

  const isAppBranch = branch === 'app';
  const isKiosqueBranch = branch === 'kiosque';
  const isEventBranch = branch === 'evenement';
  const regSpec = getBranchRegulationSpec(branch);
  const branchCanonicalHash = isAppBranch
    ? '#apps'
    : isKiosqueBranch
      ? '#kiosque'
      : isEventBranch
        ? '#evenement'
        : regSpec.hashPath;
  const branchCanonicalUrl = getLiveBoutiqueUrl(branchCanonicalHash);

  const branchItems = items.filter((item) => {
    if (item.status && item.status !== 'Publié') return false;
    if (searchQuery.trim().length > 0) return true;
    return item.branch === branch;
  });

  const spotlightItem =
    branchItems.find((item) => item.blocks?.includes('vvip') || item.blocks?.includes('vedette')) ||
    branchItems[0];

  const categories = ['Toutes', ...Array.from(new Set(branchItems.map((i) => i.category)))];

  const isFiltering =
    searchQuery.trim().length > 0 ||
    selectedCategory !== 'Toutes' ||
    priceFilter !== 'all';

  const filtered = branchItems.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      q.length === 0 ||
      item.title.toLowerCase().includes(q) ||
      (item.subtitle ?? '').toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.creator.toLowerCase().includes(q) ||
      item.country.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.sha256OrIsbn.toLowerCase().includes(q);

    const matchesCategory = selectedCategory === 'Toutes' || item.category === selectedCategory;
    const matchesPrice =
      priceFilter === 'all' ||
      (priceFilter === 'free' && item.priceUsd === 0) ||
      (priceFilter === 'paid' && item.priceUsd > 0);

    return matchesSearch && matchesCategory && matchesPrice;
  });

  const headingTitle =
    searchQuery.trim().length > 0
      ? `Résultats pour « ${searchQuery} »`
      : branchDef?.name ||
        (isAppBranch
          ? 'Himara App — Applications'
          : isKiosqueBranch
            ? 'Himara Kiosque — Livres & Articles'
            : isEventBranch
              ? 'Himara Événement — Événements & Billetterie'
              : branch);

  const headingDescription =
    branchDef?.description ||
    (isAppBranch
      ? 'Applications vérifiées pour Android, iPhone, Windows, macOS, Linux et Web.'
      : isKiosqueBranch
        ? "Livres, mémoires, musique, films, œuvres d'art et papeterie officielle."
        : isEventBranch
          ? 'Conférences, concerts, salons, formations, galas et billetterie QR Code.'
          : 'Catalogue officiel de la branche.');

  const resolveBranchLabel = (itemBranch: string) =>
    itemBranch === 'app'
      ? 'Himara App'
      : itemBranch === 'kiosque'
        ? 'Himara Kiosque'
        : itemBranch === 'evenement'
          ? 'Himara Événement'
          : branchDef?.name ?? itemBranch;

  const isRecentUserItem = (item: StoreItem) =>
    item.id.startsWith('app-custom-') ||
    item.id.startsWith('kiosque-custom-') ||
    item.id.startsWith('event-custom-') ||
    item.id.startsWith('custom-item-') ||
    item.id.startsWith('ai-item-');

  const branchCarouselSpecs = getBranchCarouselSpecs(branch, headingTitle, carouselBlocks);

  const getBlockItems = (bIdx: number, blockId: string) =>
    buildUniformBranchCarouselItems(
      bIdx,
      blockId,
      branchItems,
      (it) => it.blocks,
      isRecentUserItem
    );

  // Reset carousel pages when branch or item count changes
  useEffect(() => {
    setBlockPages({});
    setSelectedCategory('Toutes');
    setPriceFilter('all');
    setVisibleFilteredCount(12);
  }, [branch]);

  useEffect(() => {
    setVisibleFilteredCount(12);
  }, [searchQuery, selectedCategory, priceFilter]);

  // Harmonious auto-advance matching StorefrontHome
  useEffect(() => {
    if (!animateSmooth || isFiltering || branchItems.length === 0) return;
    const timers: number[] = [];

    branchCarouselSpecs.forEach((spec, bIdx) => {
      const blockItems = getBlockItems(bIdx, spec.id);
      const totalPages = Math.max(1, Math.ceil(blockItems.length / 4));
      if (totalPages <= 1) return;

      const intervalMs = Math.max(4, spec.autoIntervalSec || 9) * 1000;
      const t = window.setInterval(() => {
        if (hoveredBlock === spec.id) return;
        setBlockPages((prev) => ({
          ...prev,
          [spec.id]: ((prev[spec.id] ?? 0) + 1) % totalPages,
        }));
      }, intervalMs);
      timers.push(t);
    });

    return () => timers.forEach((t) => window.clearInterval(t));
  }, [animateSmooth, isFiltering, branch, branchItems.length, hoveredBlock]);

  const handleToggleBlockPage = (blockId: string, nextPage: number) => {
    setBlockPages((prev) => ({ ...prev, [blockId]: nextPage }));
  };

  const renderStoreItemCard = (item: StoreItem, keyValue: string) => {
    const heroPhoto = item.coverImageUrl || '';
    return (
      <article
        key={keyValue}
        className={`${cardRadius} group bg-[#FAF9F5] dark:bg-[#17261F] border border-[#17231D]/12 dark:border-white/12 hover:border-[#D4A537]/80 overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
      >
        <button
          type="button"
          onClick={() => onNavigate('product-detail', { itemId: item.id })}
          className="w-full overflow-hidden bg-[#F2F0E6] dark:bg-[#0F1E17] text-left cursor-pointer border-b border-[#17231D]/10 dark:border-white/10"
        >
          <ResilientImage
            src={heroPhoto}
            alt={item.title}
            fallbackTitle={item.title}
            fallbackCode={item.code}
            branch={item.branch}
            className="block w-full h-auto max-h-[500px] object-contain mx-auto group-hover:scale-[1.01] transition-transform duration-500"
          />
          <div className="px-5 py-2.5 bg-[#113B2B] text-white flex items-center justify-between gap-3">
            <div className="text-xs font-medium text-[#E7E5DA] truncate">
              {resolveBranchLabel(item.branch)} · {item.category}
            </div>
            <div className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#D4A537] shrink-0">
              {formatStorePrice(item.priceUsd, currency)}
            </div>
          </div>
        </button>

        <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-xs text-[#5B675F] dark:text-[#A9B5AD]">
              <span className="truncate">
                {item.creator} · {item.country} · {item.versionOrYear}
              </span>
              {item.reviewCount > 0 && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                  <Star className="w-3.5 h-3.5 fill-[#D4A537] text-[#D4A537]" />
                  {item.rating.toFixed(1)} ({item.reviewCount})
                </span>
              )}
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#17231D] dark:text-white leading-snug line-clamp-2">
              {item.title}
            </h3>
            <p className="text-sm text-[#4F5B53] dark:text-[#C2CCC5] leading-relaxed line-clamp-3">
              {item.summary}
            </p>
          </div>

          <TableauActionsBar
            targetId={`item:${item.id}`}
            permalinkHash={`#produit/${encodeURIComponent(item.id)}`}
            title={item.title}
            externalUrl={findBranchItemExternalUrl(item)}
            externalLabel="Site / Accès"
            counts={reactionsMap[`item:${item.id}`]}
            userEmotions={userEmotionsMap[`item:${item.id}`]}
            onToggleEmotion={onToggleEmotion}
            showEmotions={enableEmotions}
            onOpenInternal={() => onNavigate('product-detail', { itemId: item.id })}
          />

          <div className="pt-3 border-t border-[#17231D]/10 dark:border-white/10 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigate('product-detail', { itemId: item.id })}
              style={{ backgroundColor: primaryColor }}
              className="flex-1 min-h-[42px] px-4 py-2 rounded-full hover:opacity-90 text-white text-xs sm:text-sm font-semibold transition-opacity whitespace-nowrap cursor-pointer"
            >
              Voir la fiche
            </button>
            <button
              type="button"
              onClick={() => onAddToCart(item)}
              aria-label={`Ajouter ${item.title} au panier`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full border border-[#17231D]/20 dark:border-white/20 hover:border-[#D4A537] text-[#17231D] dark:text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Panier</span>
            </button>
          </div>
        </div>
      </article>
    );
  };

  const BRANCH_HERO_GALLERY = isAppBranch
    ? [
        { src: '/assets/aistudio/images__49__16a3c999.jpeg', label: 'Applications RDC & Monde' },
        { src: '/assets/aistudio/images__53__dc0480fb.jpeg', label: 'Mobile Money & Fintech' },
        { src: '/assets/aistudio/images__54__5d39f717.jpeg', label: 'APK vérifiés SHA-256' },
      ]
    : [
        { src: heroBannerImg, label: 'Vitrine Himara' },
        { src: sitesStudioImg, label: 'Édition officielle' },
      ];

  return (
    <div className="pb-20">
      {/* En-tête cinématique avec doubles vidéos et photos en fond comme Himara Render */}
      <section className="relative overflow-hidden bg-[#060916] text-white border-b border-[#D4A537]/40">
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          <div className="w-full h-full grid grid-cols-2">
            {DASHBOARD_AMBIENT_VIDEOS.map((vid) => (
              <video
                key={`branch-bg-${vid.id}`}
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
                'linear-gradient(155deg, rgba(6, 15, 22, 0.72) 0%, rgba(17, 59, 43, 0.56) 52%, rgba(6, 9, 22, 0.88) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 max-w-[1360px] mx-auto px-4 md:px-8 py-10 sm:py-12 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <button
                type="button"
                onClick={() => onNavigate('render-home')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4A537] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour sur Himara Render</span>
              </button>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
                {headingTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#E7ECEA]">{headingDescription}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isAppBranch && (
                <button
                  type="button"
                  onClick={() => onNavigate('render-apps')}
                  className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-full bg-[#113B2B] hover:bg-[#19543D] border border-[#D4A537]/60 text-[#F0C75A] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Ouvrir l’espace Himara App’s</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    isAppBranch
                      ? 'publish-app'
                      : isKiosqueBranch
                        ? 'publish-kiosque'
                        : isEventBranch
                          ? 'publish-event'
                          : 'publish-select'
                  )
                }
                className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-sm font-bold transition-colors cursor-pointer shadow-md"
              >
                <PlusCircle className="w-4 h-4" />
                <span>
                  {isAppBranch
                    ? 'Publier une application (Formulaire complet)'
                    : isKiosqueBranch
                      ? 'Publier un livre ou article'
                      : isEventBranch
                        ? 'Publier un événement'
                        : 'Publier sur Himara Render'}
                </span>
              </button>
            </div>
          </div>

          {/* Symbole de lien direct de la branche + accès règlement */}
          <div className="rounded-xl bg-[#07131A]/80 border border-[#D4A537]/45 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <a
                href={`/${branchCanonicalHash}`}
                onClick={(e) => {
                  e.preventDefault();
                  window.location.hash = branchCanonicalHash;
                }}
                title={`Ouvrir ${regSpec.branchName}`}
                aria-label={`Ouvrir ${regSpec.branchName}`}
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#D4A537]/15 border border-[#D4A537]/50 text-[#D4A537] hover:bg-[#D4A537] hover:text-[#17231D] transition-colors"
              >
                <Link2 className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextSafely(branchCanonicalUrl || `/${branchCanonicalHash}`);
                  if (ok) {
                    setBranchLinkCopied(true);
                    window.setTimeout(() => setBranchLinkCopied(false), 2200);
                  }
                }}
                title={branchLinkCopied ? 'Lien copié' : `Copier le lien ${regSpec.branchName}`}
                aria-label={branchLinkCopied ? 'Lien copié' : `Copier le lien ${regSpec.branchName}`}
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] cursor-pointer transition-colors"
              >
                {branchLinkCopied ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
              <span className="text-[#CBD5E1] font-medium">
                {regSpec.branchName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('legal', { legalSlug: regSpec.contractSlug })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-white/25 hover:border-[#D4A537] text-white font-semibold cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4A537]" />
              <span>Règlement &amp; Reçus QR</span>
            </button>
          </div>

          {/* Galerie photos en vitrine dans l'en-tête */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {BRANCH_HERO_GALLERY.map((photo) => (
              <div
                key={photo.label}
                className="relative h-28 sm:h-32 rounded-xl overflow-hidden border border-[#D4A537]/40 bg-[#0B1410]/80 shadow-md"
              >
                <img
                  src={photo.src}
                  alt={photo.label}
                  className={`w-full h-full object-cover opacity-80 ${animateSmooth ? 'himara-ken-burns' : ''}`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <span className="absolute bottom-2.5 left-3 text-xs font-bold text-[#F0C75A]">
                  {photo.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {design?.showOkapiDecor !== false && (
        <div className="okapi-divider" aria-hidden="true" />
      )}

      <div className="max-w-[1360px] mx-auto px-4 md:px-8 pt-8 space-y-8">
      {/* Tableau de bord À la une VVIP + Règlement & Reçus de la branche avec fond vidéo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {spotlightItem && (
          <div className="lg:col-span-7 relative overflow-hidden rounded-2xl bg-[#060916] text-white border border-[#D4A537]/50 p-6 shadow-xl flex flex-col justify-between gap-5">
            <video
              src={DASHBOARD_AMBIENT_VIDEOS[1].src}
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
                  'linear-gradient(125deg, rgba(6, 12, 24, 0.92) 0%, rgba(17, 59, 43, 0.72) 55%, rgba(6, 9, 22, 0.88) 100%)',
              }}
              aria-hidden="true"
            />
            <div className="relative z-10 flex flex-col sm:flex-row gap-5 items-start">
              <ResilientImage
                src={spotlightItem.coverImageUrl || ''}
                alt={spotlightItem.title}
                fallbackTitle={spotlightItem.title}
                fallbackCode={spotlightItem.code}
                branch={spotlightItem.branch}
                className="w-24 sm:w-28 h-32 sm:h-36 rounded-xl object-cover border border-[#D4A537]/60 shrink-0 shadow-lg bg-black/40"
              />
              <div className="space-y-2 min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 bg-[#D4A537] text-[#17231D] rounded-full px-3 py-0.5 text-[11px] font-bold">
                  <Crown className="w-3.5 h-3.5" />
                  <span>À la une · {regSpec.branchName}</span>
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                  {spotlightItem.title}
                </h2>
                <p className="text-xs text-[#E7ECEA] line-clamp-3">
                  {spotlightItem.summary}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#F0C75A]">
                  <span>{spotlightItem.creator}</span>
                  <span>·</span>
                  <span>{formatStorePrice(spotlightItem.priceUsd, currency)}</span>
                  <span>·</span>
                  <a
                    href={`/#produit/${encodeURIComponent(spotlightItem.id)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('product-detail', { itemId: spotlightItem.id });
                    }}
                    title={`Ouvrir ${spotlightItem.title}`}
                    aria-label={`Ouvrir ${spotlightItem.title}`}
                    className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/10 hover:bg-[#D4A537] hover:text-[#17231D] transition-colors"
                  >
                    <Link2 className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/15">
              <button
                type="button"
                onClick={() => onNavigate('product-detail', { itemId: spotlightItem.id })}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-xs font-bold cursor-pointer"
              >
                <span>Découvrir &amp; obtenir</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onAddToCart(spotlightItem)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full border border-white/30 hover:border-[#D4A537] text-white text-xs font-semibold cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Ajouter au panier</span>
              </button>
            </div>
          </div>
        )}

        <div
          className={`${
            spotlightItem ? 'lg:col-span-5' : 'lg:col-span-12'
          } relative overflow-hidden rounded-2xl bg-[#071813] text-white border border-[#D4A537]/50 p-6 shadow-xl flex flex-col justify-between gap-4`}
        >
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
                'linear-gradient(145deg, rgba(6, 15, 22, 0.90) 0%, rgba(17, 59, 43, 0.80) 100%)',
            }}
            aria-hidden="true"
          />
          <div className="relative z-10 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D4A537]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Règlement &amp; Reçus QR · {regSpec.branchName}</span>
            </div>
            <div className="text-[11px] font-mono text-[#B6F3D1]">{regSpec.receiptHeader}</div>
            <p className="text-xs text-[#E7ECEA] leading-relaxed">{regSpec.regulationSummary}</p>
            <div className="rounded-lg bg-black/35 border border-[#D4A537]/30 px-3 py-2 text-[11px] text-[#F4F3EB] flex items-start gap-2">
              <QrCode className="w-4 h-4 text-[#D4A537] shrink-0 mt-0.5" />
              <span>{regSpec.receiptGuarantee}</span>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 pt-2 border-t border-white/15">
            <button
              type="button"
              onClick={() => onNavigate('legal', { legalSlug: regSpec.contractSlug })}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#D4A537]" />
              <span>Lire le contrat de branche</span>
            </button>
            <button
              type="button"
              disabled={legalPdfBusy}
              onClick={async () => {
                setLegalPdfBusy(true);
                try {
                  await downloadCompleteLegalPackPdf();
                } finally {
                  setLegalPdfBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{legalPdfBusy ? 'PDF...' : 'Pack légal PDF'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-4 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#113B2B] text-white'
                  : 'bg-[#FAF9F5] dark:bg-[#17261F] text-[#17231D] dark:text-[#E7E5DA] border border-[#17231D]/10 dark:border-white/10 hover:border-[#D4A537]/60'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isFiltering && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Toutes');
                setPriceFilter('all');
                onSearchChange('');
              }}
              className="px-3 py-1.5 rounded-lg text-xs text-[#113B2B] dark:text-[#D4A537] underline cursor-pointer"
            >
              Tout afficher (6 carrousels)
            </button>
          )}
          <div className="inline-flex p-1 rounded-lg bg-[#FAF9F5] dark:bg-[#17261F] border border-[#17231D]/10 dark:border-white/10">
            {[
              { id: 'all' as const, label: 'Tous' },
              { id: 'free' as const, label: 'Gratuit' },
              { id: 'paid' as const, label: 'Payant' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPriceFilter(opt.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  priceFilter === opt.id
                    ? 'bg-white dark:bg-[#113B2B] text-[#17231D] dark:text-white shadow-xs'
                    : 'text-[#5B675F] dark:text-[#B4BEB7]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mode filtré OU 6 Blocs Carrousels x 4 gros tableaux uniformes */}
      {isFiltering ? (
        filtered.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-10 text-center">
            <p className="text-base font-medium text-[#17231D] dark:text-white mb-2">
              Aucun article disponible pour ces critères pour le moment.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Toutes');
                setPriceFilter('all');
                onSearchChange('');
              }}
              className="mt-2 px-5 py-2 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
              <span>
                {filtered.length} tableau{filtered.length > 1 ? 'x' : ''} correspondant
                {filtered.length > 1 ? 's' : ''} à votre sélection
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filtered.slice(0, visibleFilteredCount).map((item) => renderStoreItemCard(item, item.id))}
            </div>
            {filtered.length > visibleFilteredCount && (
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleFilteredCount((c) => c + 12)}
                  className="px-6 py-2.5 rounded-full bg-[#113B2B] hover:bg-[#19543D] text-white text-xs font-bold cursor-pointer shadow-sm"
                >
                  Afficher plus (+{Math.min(12, filtered.length - visibleFilteredCount)} résultats)
                </button>
              </div>
            )}
          </div>
        )
      ) : branchItems.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-10 text-center">
          <p className="text-base font-medium text-[#17231D] dark:text-white mb-2">
            Aucun article publié dans cette branche pour le moment.
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#113B2B] dark:text-[#D4A537] uppercase mb-1">
                Présentation uniforme · Six grands carrousels
              </p>
              <h2 className="font-display text-2xl font-bold text-[#17231D] dark:text-white">
                Six blocs carrousels · Quatre tableaux par bloc
              </h2>
            </div>
            <span className="text-xs font-mono text-[#5B675F] dark:text-[#B4BEB7]">
              6 carrousels × 4 tableaux (2 en haut + 2 en bas)
            </span>
          </div>

          {branchCarouselSpecs.map((spec, bIdx) => {
            const blockItems = getBlockItems(bIdx, spec.id);
            const totalPages = Math.max(1, Math.ceil(blockItems.length / 4));
            const currentPage = Math.min(blockPages[spec.id] ?? 0, totalPages - 1);
            const visibleFour = blockItems.slice(currentPage * 4, currentPage * 4 + 4);

            return (
              <div
                key={spec.id}
                onMouseEnter={() => setHoveredBlock(spec.id)}
                onMouseLeave={() => setHoveredBlock(null)}
                className={`${cardRadius} bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 overflow-hidden shadow-sm`}
              >
                {/* En-tête raffiné du bloc carrousel avec fond vidéo */}
                <div className="relative h-28 sm:h-32 overflow-hidden text-white px-6 sm:px-8 py-5 flex items-end justify-between gap-4 bg-[#0B1410]">
                  <video
                    src={DASHBOARD_AMBIENT_VIDEOS[bIdx % DASHBOARD_AMBIENT_VIDEOS.length].src}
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
                      background: `linear-gradient(110deg, ${primaryColor}E8 0%, ${primaryColor}BA 65%, #0C1B14EE 100%)`,
                    }}
                    aria-hidden="true"
                  />
                  <div className="relative z-10 min-w-0">
                    <span
                      className="text-[11px] font-bold tracking-wider uppercase block mb-1"
                      style={{ color: accentColor }}
                    >
                      {spec.badge}
                    </span>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                      {spec.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#DCE3DC] truncate mt-0.5">
                      {spec.subtitle}
                    </p>
                  </div>

                  <div className="relative z-10 hidden sm:flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleBlockPage(
                          spec.id,
                          (currentPage - 1 + totalPages) % totalPages
                        )
                      }
                      aria-label={`Page précédente pour ${spec.title}`}
                      className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-mono text-xs tabular-nums text-white/90 px-2">
                      {currentPage + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleBlockPage(spec.id, (currentPage + 1) % totalPages)
                      }
                      aria-label={`Page suivante pour ${spec.title}`}
                      className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Grille stricte 2 en haut + 2 en bas = 4 gros tableaux par bloc */}
                <div className="p-5 sm:p-7 overflow-hidden">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${spec.id}-page-${currentPage}`}
                      initial={animateSmooth ? { opacity: 0, y: 10 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      exit={animateSmooth ? { opacity: 0, y: -10 } : undefined}
                      transition={{ duration: 0.3, ease: 'easeOut' }}
                      className="grid grid-cols-1 md:grid-cols-2 gap-6"
                    >
                      {visibleFour.map((item, itemIdx) =>
                        renderStoreItemCard(
                          item,
                          `${spec.id}-${currentPage}-${item.id}-${itemIdx}`
                        )
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Barre de pagination du bloc */}
                <div className="px-6 py-3.5 flex items-center justify-between gap-3 border-t border-[#17231D]/10 dark:border-white/10 bg-[#FAF9F5]/60 dark:bg-[#101C16]/60">
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleBlockPage(
                        spec.id,
                        (currentPage - 1 + totalPages) % totalPages
                      )
                    }
                    aria-label={`Lot précédent pour ${spec.title}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#4F5B53] dark:text-[#CFCBC0] hover:text-[#113B2B] dark:hover:text-[#D4A537] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">Précédent</span>
                  </button>

                  <div className="flex items-center gap-2.5 text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: totalPages }).map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleToggleBlockPage(spec.id, idx)}
                          aria-label={`Afficher le lot ${idx + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === currentPage
                              ? 'w-5 bg-[#113B2B] dark:bg-[#D4A537]'
                              : 'w-2 border border-[#113B2B]/40 dark:border-white/40'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-mono tabular-nums">
                      {blockItems.length} tableaux · Auto {spec.autoIntervalSec}s
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleToggleBlockPage(spec.id, (currentPage + 1) % totalPages)
                    }
                    aria-label={`Lot suivant pour ${spec.title}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#4F5B53] dark:text-[#CFCBC0] hover:text-[#113B2B] dark:hover:text-[#D4A537] cursor-pointer"
                  >
                    <span className="hidden sm:inline">Suivant</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
