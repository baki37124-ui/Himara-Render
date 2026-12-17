import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Globe,
  Link2,
  Lock,
  MapPin,
  Minus,
  Plus,
  PlusCircle,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Ticket,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DASHBOARD_AMBIENT_VIDEOS } from '../data/globalLanguagesAndCountries';
import { getBranchRegulationSpec } from '../data/himaraLegalCharter';
import type {
  DesignConfig,
  EventTicketTier,
  OrderReceipt,
  PageRoute,
  PaymentMethodConfig,
  StoreItem,
  SystemConfig,
} from '../types/himara';
import { buildTierItemId, extractEventTicketTiers } from '../utils/eventTicketing';
import { formatStorePrice } from '../utils/formatPrice';
import { copyTextSafely, getLiveBoutiqueUrl, safeFetchJson } from '../utils/himaraHelpers';
import { ClientReviewsSpace } from './ClientReviewsSpace';
import { PaymentBrandLogo } from './PaymentBrandLogo';
import { ResilientImage } from './ResilientImage';
import {
  TableauActionsBar,
  type EmotionKey,
  type TableauReactionsMap,
  type UserEmotionsMap,
} from './TableauActionsBar';

interface HimaraEventSpaceProps {
  items: StoreItem[];
  system: SystemConfig;
  design: DesignConfig;
  paymentMethods: PaymentMethodConfig[];
  orders: OrderReceipt[];
  isAdmin: boolean;
  adminSessionToken: string;
  searchQuery: string;
  reactionsMap?: TableauReactionsMap;
  userEmotionsMap?: UserEmotionsMap;
  enableEmotions?: boolean;
  defaultAuthorName?: string;
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  onSearchChange: (q: string) => void;
  onSetEventVisibilityAdmin?: (
    visibility: 'public' | 'private',
    extra?: { privateNotice?: string; autoPrivateWhenTickets?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  onAddEventTicketsToCart: (
    eventItem: StoreItem,
    selections: Array<{ tier: EventTicketTier; quantity: number }>,
    goCheckout: boolean
  ) => void;
  onNavigate: (
    route: PageRoute,
    opts?: { itemId?: string; branchId?: string; legalSlug?: string; adminTab?: string }
  ) => void;
}

export function HimaraEventSpace({
  items,
  system,
  design,
  paymentMethods,
  orders,
  isAdmin,
  adminSessionToken,
  searchQuery,
  reactionsMap = {},
  userEmotionsMap = {},
  enableEmotions = true,
  defaultAuthorName = '',
  onToggleEmotion,
  onSearchChange,
  onSetEventVisibilityAdmin,
  onAddEventTicketsToCart,
  onNavigate,
}: HimaraEventSpaceProps) {
  const isPrivateMode = system.eventSpaceVisibility === 'private';
  const regSpec = getBranchRegulationSpec('evenement');
  const branchCanonicalUrl = getLiveBoutiqueUrl(regSpec.hashPath);

  const eventItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (it.branch !== 'evenement') return false;
      if (it.status && it.status !== 'Publié' && !isAdmin) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        (it.subtitle || '').toLowerCase().includes(q) ||
        it.creator.toLowerCase().includes(q) ||
        it.country.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q)
      );
    });
  }, [items, isAdmin, searchQuery]);

  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => eventItems[0]?.id || ''
  );
  const activeEvent =
    eventItems.find((e) => e.id === selectedEventId) || eventItems[0] || null;

  const [viewMode, setViewMode] = useState<'presentation' | 'seat-picker'>('presentation');
  const [activeTab, setActiveTab] = useState<'presentation' | 'infos'>('presentation');
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [insuranceModalOpen, setInsuranceModalOpen] = useState(false);
  const [branchLinkCopied, setBranchLinkCopied] = useState(false);

  // Seat & Tariff Picker state
  const [mapZoom, setMapZoom] = useState(1);
  const [focusedTierId, setFocusedTierId] = useState<string | null>(null);
  const [tiersCollapsed, setTiersCollapsed] = useState(false);
  const [tierQuantities, setTierQuantities] = useState<Record<string, number>>({});

  // Admin quick visibility toggle state
  const [visBusy, setVisBusy] = useState(false);
  const [visMessage, setVisMessage] = useState('');

  const tiers = useMemo(
    () => (activeEvent ? extractEventTicketTiers(activeEvent) : []),
    [activeEvent]
  );

  const selectedTierEntries = useMemo(
    () =>
      tiers
        .map((tier) => ({ tier, quantity: tierQuantities[tier.id] || 0 }))
        .filter((entry) => entry.quantity > 0),
    [tiers, tierQuantities]
  );

  const totalSeatsSelected = selectedTierEntries.reduce((s, e) => s + e.quantity, 0);
  const totalAmountUsd = selectedTierEntries.reduce(
    (s, e) => s + e.tier.priceUsd * e.quantity,
    0
  );

  const activePaymentMethods = paymentMethods.filter((pm) => pm.enabled);

  const handleSelectEvent = (evtId: string) => {
    setSelectedEventId(evtId);
    setViewMode('presentation');
    setActiveTab('presentation');
    setTierQuantities({});
    setFocusedTierId(null);
    setAboutExpanded(false);
  };

  const updateTierQty = (tierId: string, delta: number) => {
    setTierQuantities((prev) => {
      const nextVal = Math.max(0, Math.min(20, (prev[tierId] || 0) + delta));
      return { ...prev, [tierId]: nextVal };
    });
  };

  const handleAdminToggleVisibility = async () => {
    if (!isAdmin) return;
    const nextVis = isPrivateMode ? 'public' : 'private';
    setVisBusy(true);
    setVisMessage('');
    try {
      if (onSetEventVisibilityAdmin) {
        const res = await onSetEventVisibilityAdmin(nextVis);
        setVisMessage(
          res.ok
            ? `Espace Événement basculé en mode ${nextVis === 'private' ? 'Privé (Admin uniquement)' : 'Public'}.`
            : res.error || 'Erreur lors du changement de visibilité.'
        );
      } else {
        const res = await safeFetchJson<{ ok?: boolean; error?: string }>(
          '/api/admin/event-visibility',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminSessionToken}`,
            },
            body: JSON.stringify({ visibility: nextVis }),
          },
          0
        );
        setVisMessage(
          res.ok
            ? `Espace Événement basculé en mode ${nextVis === 'private' ? 'Privé' : 'Public'}.`
            : res.data?.error || 'Action refusée.'
        );
      }
    } finally {
      setVisBusy(false);
    }
  };

  // ÉCRAN PRIVÉ STRICT POUR TOUT VISITEUR / NON-ADMIN LORSQUE L'ESPACE EST PRIVÉ
  if (isPrivateMode && !isAdmin) {
    return (
      <div className="min-h-[75vh] bg-[#FAF9F5] dark:bg-[#0B1410] pb-20">
        <section className="relative overflow-hidden bg-[#060916] text-white border-b border-[#D4A537]/40 py-14">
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
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(155deg, rgba(6, 15, 22, 0.85) 0%, rgba(17, 59, 43, 0.72) 100%)',
            }}
          />
          <div className="relative z-10 max-w-3xl mx-auto px-4 md:px-8 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#D4A537]/15 border border-[#D4A537]/50 flex items-center justify-center text-[#D4A537]">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
              Espace Himara Événement en accès privé
            </h1>
            <p className="text-sm sm:text-base text-[#DCE3DC] leading-relaxed">
              {system.eventPrivateNotice ||
                'Lorsqu’il y a des billets à vendre ou un événement actif, seul l’Administrateur souverain peut rendre cet espace public ou privé.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('render-home')}
                className="min-h-[44px] px-5 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-sm font-bold cursor-pointer"
              >
                Retour à Himara Render
              </button>
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="min-h-[44px] px-5 rounded-lg border border-white/25 hover:border-[#D4A537] text-white text-sm font-semibold cursor-pointer"
              >
                Connexion Administrateur
              </button>
            </div>
          </div>
        </section>

        <div className="max-w-4xl mx-auto px-4 md:px-8 pt-10">
          <ClientReviewsSpace
            branch="evenement"
            defaultAuthorName={defaultAuthorName}
            orders={orders}
            isAdmin={false}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="pb-24 bg-[#FAF9F5] dark:bg-[#0B1410]">
      {/* Barre de contrôle Administrateur exclusif Public / Privé */}
      {isAdmin && (
        <div className="bg-[#0B1914] text-white border-b border-[#D4A537]/40 px-4 md:px-8 py-3">
          <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              {isPrivateMode ? (
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Unlock className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>
                <strong>Contrôle Administrateur Himara Événement :</strong> Actuellement{' '}
                <strong className={isPrivateMode ? 'text-amber-300' : 'text-emerald-300'}>
                  {isPrivateMode ? 'PRIVÉ (Admin uniquement)' : 'PUBLIC (Ouvert aux clients)'}
                </strong>
                {' · '}
                {eventItems.length} événement{eventItems.length > 1 ? 's' : ''} actif
                {eventItems.length > 1 ? 's' : ''}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={visBusy}
                onClick={() => void handleAdminToggleVisibility()}
                className={`min-h-[36px] px-4 rounded-lg font-bold text-xs cursor-pointer transition-colors ${
                  isPrivateMode
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-amber-400 hover:bg-amber-300 text-[#070914]'
                }`}
              >
                {visBusy
                  ? 'Enregistrement…'
                  : isPrivateMode
                    ? 'Rendre cet espace PUBLIC'
                    : 'Passer cet espace en PRIVÉ'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin', { adminTab: 'system' })}
                className="min-h-[36px] px-3 rounded-lg border border-white/25 hover:border-[#D4A537] text-white text-xs font-medium cursor-pointer"
              >
                Réglages Admin complets
              </button>
            </div>
          </div>
          {visMessage && (
            <div className="max-w-[1200px] mx-auto mt-1.5 text-xs text-[#D4A537] font-medium">
              {visMessage}
            </div>
          )}
        </div>
      )}

      {/* En-tête cinématique avec doubles vidéos de fond comme Himara Render */}
      <section className="relative overflow-hidden bg-[#060916] text-white border-b border-[#D4A537]/40">
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          <div className="w-full h-full grid grid-cols-2">
            {DASHBOARD_AMBIENT_VIDEOS.map((vid) => (
              <video
                key={`evt-bg-${vid.id}`}
                src={vid.src}
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-full object-cover opacity-80"
              />
            ))}
          </div>
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(155deg, rgba(6, 15, 22, 0.78) 0%, rgba(17, 59, 43, 0.65) 55%, rgba(6, 9, 22, 0.90) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 max-w-[1200px] mx-auto px-4 md:px-8 py-8 sm:py-10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <button
                type="button"
                onClick={() => onNavigate('render-home')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4A537] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour sur Himara Render</span>
              </button>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                Himara Événement · Billetterie Officielle
              </h1>
              <p className="text-xs sm:text-sm text-[#DCE3DC]">
                Réservation interactive sur plan, E-ticket QR chiffré, contrat Événement 7 % et espace appréciations clients.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextSafely(branchCanonicalUrl || `/${regSpec.hashPath}`);
                  if (ok) {
                    setBranchLinkCopied(true);
                    window.setTimeout(() => setBranchLinkCopied(false), 2200);
                  }
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg border border-white/25 hover:border-[#D4A537] text-white text-xs font-semibold cursor-pointer"
              >
                {branchLinkCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5 text-[#D4A537]" />}
                <span>{branchLinkCopied ? 'Lien copié' : 'Lien #evenement'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('publish-event')}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-xs sm:text-sm font-bold cursor-pointer shadow-md"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Publier un événement</span>
              </button>
            </div>
          </div>

          {/* Barre de sélection rapide d'événements */}
          {eventItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {eventItems.map((evt) => {
                const isSel = activeEvent?.id === evt.id;
                return (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => handleSelectEvent(evt.id)}
                    className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-left ${
                      isSel
                        ? 'bg-[#D4A537] text-[#17231D] font-bold shadow'
                        : 'bg-[#0B1410]/75 text-white border border-white/20 hover:border-[#D4A537]/60'
                    }`}
                  >
                    <span className="block truncate max-w-[230px]">{evt.title}</span>
                  </button>
                );
              })}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="text-xs text-[#D4A537] underline cursor-pointer ml-2"
                >
                  Réinitialiser recherche
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {design?.showOkapiDecor !== false && <div className="okapi-divider" aria-hidden="true" />}

      <div className="max-w-[1160px] mx-auto px-4 md:px-8 pt-8 space-y-10">
        {!activeEvent ? (
          <div className="rounded-2xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-10 text-center space-y-4">
            <p className="text-base font-semibold text-[#17231D] dark:text-white">
              Aucun événement publié ne correspond à votre sélection pour le moment.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('publish-event')}
              className="min-h-[44px] px-5 rounded-lg bg-[#113B2B] text-white text-sm font-semibold cursor-pointer"
            >
              Créer le premier événement
            </button>
          </div>
        ) : viewMode === 'seat-picker' ? (
          /* ================================================================
             ÉCRAN 2 : CHOIX DES PLACES PAR TARIF & PLAN INTERACTIF DE LA SALLE
             (Inspiré des vidéos 1–3, adapté à Himara Événement)
             ================================================================ */
          <section className="rounded-2xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 overflow-hidden shadow-lg">
            {/* En-tête barre retour + événement */}
            <div className="bg-[#0B1410] text-white px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setViewMode('presentation')}
                  aria-label="Retour à la présentation de l'événement"
                  className="min-w-[40px] min-h-[40px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-[#D4A537] shrink-0" />
                    <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
                      {activeEvent.title}
                    </h2>
                  </div>
                  <p className="text-xs text-[#B8C7BE] truncate">
                    {activeEvent.technicalSpecs?.Lieu || activeEvent.country} ·{' '}
                    {activeEvent.technicalSpecs?.['Date & Heure'] || activeEvent.versionOrYear}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('cart')}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg border border-white/20 text-xs font-semibold text-white cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-[#D4A537]" />
                <span>Voir panier</span>
              </button>
            </div>

            <div className="p-5 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {activeEvent.technicalSpecs?.['Date & Heure'] || activeEvent.versionOrYear}
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#17231D] dark:text-white">
                    Choisissez vos places par tarif
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTiersCollapsed((v) => !v)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg border border-[#17231D]/15 dark:border-white/15 text-xs font-semibold text-[#17231D] dark:text-white cursor-pointer"
                >
                  <span>{tiersCollapsed ? 'Tout déplier' : 'Tout replier'}</span>
                  {tiersCollapsed ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronUp className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Plan interactif de la salle avec Zoom & Zones cliquables */}
              <div className="rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E17] border border-[#17231D]/12 dark:border-white/12 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[#17231D] dark:text-white">
                    Plan interactif de la salle — cliquez sur une zone pour sélectionner son tarif
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMapZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
                      aria-label="Dézoomer le plan"
                      className="min-w-[36px] min-h-[36px] rounded-md border border-[#17231D]/15 dark:border-white/20 bg-white dark:bg-[#17261F] flex items-center justify-center cursor-pointer"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
                      aria-label="Zoomer le plan"
                      className="min-w-[36px] min-h-[36px] rounded-md border border-[#17231D]/15 dark:border-white/20 bg-white dark:bg-[#17261F] flex items-center justify-center cursor-pointer"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden rounded-lg bg-white dark:bg-[#0B1410] border border-[#17231D]/10 dark:border-white/10 p-3 flex justify-center">
                  <svg
                    viewBox="0 0 640 280"
                    className="w-full max-w-[600px] h-auto transition-transform duration-300"
                    style={{ transform: `scale(${mapZoom})` }}
                    role="img"
                    aria-label="Plan des catégories de places de la salle"
                  >
                    {/* Scène / Podium */}
                    <rect x="40" y="75" width="90" height="130" rx="10" fill="#17231D" />
                    <text
                      x="85"
                      y="144"
                      textAnchor="middle"
                      fill="#D4A537"
                      fontSize="13"
                      fontWeight="bold"
                    >
                      SCÈNE
                    </text>

                    {/* Zones dynamiques selon les tiers configurés */}
                    {tiers.map((tier, idx) => {
                      const isFocused = focusedTierId === tier.id || (tierQuantities[tier.id] || 0) > 0;
                      // Disposition spatiale logique de la scène vers les gradins
                      const coords = [
                        { x: 150, y: 75, w: 120, h: 130 },
                        { x: 282, y: 60, w: 110, h: 160 },
                        { x: 404, y: 40, w: 110, h: 200 },
                        { x: 150, y: 20, w: 242, h: 32 },
                        { x: 150, y: 228, w: 242, h: 32 },
                        { x: 526, y: 30, w: 80, h: 220 },
                      ][idx % 6];

                      return (
                        <g
                          key={tier.id}
                          onClick={() => setFocusedTierId(tier.id)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={coords.x}
                            y={coords.y}
                            width={coords.w}
                            height={coords.h}
                            rx="8"
                            fill={tier.colorHex}
                            fillOpacity={isFocused ? 0.95 : 0.72}
                            stroke={isFocused ? '#17231D' : '#FFFFFF'}
                            strokeWidth={isFocused ? 3 : 1.5}
                          />
                          <text
                            x={coords.x + coords.w / 2}
                            y={coords.y + coords.h / 2 - 4}
                            textAnchor="middle"
                            fill="#FFFFFF"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            {tier.zoneCode}
                          </text>
                          <text
                            x={coords.x + coords.w / 2}
                            y={coords.y + coords.h / 2 + 12}
                            textAnchor="middle"
                            fill="#FAF9F5"
                            fontSize="10"
                          >
                            {formatStorePrice(tier.priceUsd, system.defaultCurrency)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Légende couleurs cliquable */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {tiers.map((tier) => (
                    <button
                      key={`leg-${tier.id}`}
                      type="button"
                      onClick={() => setFocusedTierId(tier.id)}
                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer ${
                        focusedTierId === tier.id
                          ? 'border-[#17231D] dark:border-[#D4A537] bg-white dark:bg-[#17261F] font-bold'
                          : 'border-[#17231D]/12 dark:border-white/12 bg-white/70 dark:bg-[#13201A]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-xs shrink-0"
                        style={{ backgroundColor: tier.colorHex }}
                      />
                      <span>{tier.zoneCode}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Liste des catégories & tarifs avec sélecteur - qty + */}
              {!tiersCollapsed && (
                <div className="space-y-3">
                  {tiers.map((tier) => {
                    const qty = tierQuantities[tier.id] || 0;
                    const isFocused = focusedTierId === tier.id;
                    return (
                      <div
                        key={tier.id}
                        className={`rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E17] border transition-colors ${
                          isFocused || qty > 0
                            ? 'border-[#D4A537]'
                            : 'border-[#17231D]/12 dark:border-white/12'
                        }`}
                      >
                        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#17231D]/8 dark:border-white/8">
                          <div className="flex items-center gap-3">
                            <span
                              className="w-4 h-4 rounded-xs shrink-0"
                              style={{ backgroundColor: tier.colorHex }}
                            />
                            <div>
                              <div className="text-sm sm:text-base font-bold text-[#17231D] dark:text-white">
                                {tier.name}
                              </div>
                              <div className="text-xs text-[#5B675F] dark:text-[#A9B5AD]">
                                Zone {tier.zoneCode} · Contrat Himara Événement 7 %
                              </div>
                            </div>
                          </div>
                          <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-[#113B2B] dark:text-[#D4A537]">
                            {formatStorePrice(tier.priceUsd, system.defaultCurrency)}
                          </div>
                        </div>

                        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
                          <div className="text-xs sm:text-sm font-medium text-[#4F5B53] dark:text-[#C2CCC5]">
                            {tier.tariffLabel}
                          </div>

                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => updateTierQty(tier.id, -1)}
                              disabled={qty === 0}
                              aria-label={`Retirer un billet ${tier.name}`}
                              className="w-11 h-11 rounded-full border border-[#17231D]/20 dark:border-white/25 bg-white dark:bg-[#17261F] flex items-center justify-center text-[#17231D] dark:text-white disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-8 text-center font-mono tabular-nums text-base font-bold text-[#17231D] dark:text-white">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateTierQty(tier.id, 1)}
                              aria-label={`Ajouter un billet ${tier.name}`}
                              className="w-11 h-11 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer shadow-xs"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Note & récapitulatif commande */}
              <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-4">
                <p className="text-xs text-[#5B675F] dark:text-[#A9B5AD]">
                  Les billets incluent la garantie d’authenticité QR Himara Render (contrat partenaire 7 % · 93 % net organisateur).
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#113B2B] text-white">
                  <div>
                    <div className="text-xs text-[#D4A537] font-semibold">
                      {totalSeatsSelected} place{totalSeatsSelected > 1 ? 's' : ''} sélectionnée
                      {totalSeatsSelected > 1 ? 's' : ''}
                    </div>
                    <div className="font-display text-2xl font-bold tabular-nums">
                      {formatStorePrice(totalAmountUsd, system.defaultCurrency)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={totalSeatsSelected === 0}
                      onClick={() =>
                        onAddEventTicketsToCart(activeEvent, selectedTierEntries, false)
                      }
                      className="min-h-[44px] px-4 rounded-lg border border-white/30 hover:border-[#D4A537] text-white text-xs sm:text-sm font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Ajouter au panier
                    </button>
                    <button
                      type="button"
                      disabled={totalSeatsSelected === 0}
                      onClick={() =>
                        onAddEventTicketsToCart(activeEvent, selectedTierEntries, true)
                      }
                      className="min-h-[44px] px-5 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-xs sm:text-sm font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Passer au paiement
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          /* ================================================================
             ÉCRAN 1 : PRÉSENTATION COMPLÈTE DE L'ÉVÉNEMENT + ONGLETS
             (Présentation | Infos pratiques) + CTA "Choisir ses places"
             ================================================================ */
          <section className="rounded-2xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 overflow-hidden shadow-lg">
            {/* Hero événement */}
            <div className="bg-[#0B1410] text-white p-6 sm:p-8 border-b border-white/10">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 overflow-hidden rounded-xl border border-[#D4A537]/40 bg-black/40">
                  <ResilientImage
                    src={activeEvent.coverImageUrl || ''}
                    alt={activeEvent.title}
                    fallbackTitle={activeEvent.title}
                    fallbackCode={activeEvent.code}
                    branch="evenement"
                    className="w-full h-56 sm:h-64 object-contain mx-auto"
                  />
                </div>
                <div className="md:col-span-7 space-y-3">
                  <div className="text-xs font-semibold text-[#D4A537] uppercase tracking-wide">
                    {activeEvent.category} · {activeEvent.country}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                    {activeEvent.title}
                  </h2>
                  {activeEvent.subtitle && (
                    <p className="text-sm text-[#DCE3DC]">{activeEvent.subtitle}</p>
                  )}
                  <div className="pt-2 space-y-1.5 text-xs sm:text-sm text-[#E7ECEA]">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#D4A537] shrink-0" />
                      <span>
                        {activeEvent.technicalSpecs?.['Date & Heure'] ||
                          activeEvent.technicalSpecs?.['Dates & Horaires'] ||
                          activeEvent.versionOrYear}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#D4A537] shrink-0" />
                      <span>
                        {activeEvent.technicalSpecs?.Lieu ||
                          activeEvent.technicalSpecs?.['Lieu / Salle'] ||
                          activeEvent.platforms?.join(' · ') ||
                          activeEvent.country}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Barre de 2 onglets soulignés : Présentation | Infos pratiques */}
            <div className="border-b border-[#17231D]/12 dark:border-white/12 px-6 sm:px-8 flex items-center gap-8">
              <button
                type="button"
                onClick={() => setActiveTab('presentation')}
                className={`py-4 text-sm sm:text-base font-bold border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'presentation'
                    ? 'border-[#113B2B] dark:border-[#D4A537] text-[#113B2B] dark:text-[#D4A537]'
                    : 'border-transparent text-[#5B675F] dark:text-[#A9B5AD] hover:text-[#17231D] dark:hover:text-white'
                }`}
              >
                Présentation
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('infos')}
                className={`py-4 text-sm sm:text-base font-bold border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'infos'
                    ? 'border-[#113B2B] dark:border-[#D4A537] text-[#113B2B] dark:text-[#D4A537]'
                    : 'border-transparent text-[#5B675F] dark:text-[#A9B5AD] hover:text-[#17231D] dark:hover:text-white'
                }`}
              >
                Infos pratiques
              </button>
            </div>

            {/* Contenu de l'onglet actif */}
            <div className="p-6 sm:p-8 space-y-8">
              {activeTab === 'presentation' ? (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <h3 className="font-display text-xl font-bold text-[#17231D] dark:text-white">
                      À propos
                    </h3>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#5B675F] dark:text-[#D4A537]">
                      {activeEvent.creator} PRÉSENTE : {activeEvent.title}
                    </p>
                    <p className="text-sm sm:text-base text-[#35443B] dark:text-[#DCE3DC] leading-relaxed whitespace-pre-line">
                      {aboutExpanded
                        ? `${activeEvent.summary}\n\n${activeEvent.description}`
                        : activeEvent.description || activeEvent.summary}
                    </p>
                    {(activeEvent.description || '').length > 140 && (
                      <button
                        type="button"
                        onClick={() => setAboutExpanded((v) => !v)}
                        className="text-xs font-semibold text-[#113B2B] dark:text-[#D4A537] underline cursor-pointer"
                      >
                        {aboutExpanded ? 'Voir moins' : 'Voir plus'}
                      </button>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-2">
                    <h4 className="text-sm font-bold text-[#17231D] dark:text-white">
                      Distribution / Artistes &amp; Intervenants
                    </h4>
                    <p className="text-sm font-semibold text-[#113B2B] dark:text-[#D4A537]">
                      {activeEvent.technicalSpecs?.['Intervenants / Artistes'] ||
                        activeEvent.creator}
                    </p>
                  </div>

                  <TableauActionsBar
                    targetId={`item:${activeEvent.id}`}
                    permalinkHash={`#produit/${encodeURIComponent(activeEvent.id)}`}
                    title={activeEvent.title}
                    counts={reactionsMap[`item:${activeEvent.id}`]}
                    userEmotions={userEmotionsMap[`item:${activeEvent.id}`]}
                    onToggleEmotion={onToggleEmotion}
                    showEmotions={enableEmotions}
                    onOpenInternal={() =>
                      onNavigate('product-detail', { itemId: activeEvent.id })
                    }
                  />
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <h3 className="font-display text-xl font-bold text-[#17231D] dark:text-white">
                      Infos pratiques
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div className="p-4 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E17] border border-[#17231D]/10 dark:border-white/10 space-y-1">
                        <div className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537] flex items-center gap-1.5">
                          <MapPin className="w-4 h-4" />
                          <span>Lieu &amp; Adresse</span>
                        </div>
                        <p className="text-sm font-semibold text-[#17231D] dark:text-white">
                          {activeEvent.technicalSpecs?.Lieu ||
                            activeEvent.technicalSpecs?.['Lieu / Salle'] ||
                            activeEvent.country}
                        </p>
                        {activeEvent.technicalSpecs?.Adresse && (
                          <p className="text-xs text-[#5B675F] dark:text-[#A9B5AD]">
                            {activeEvent.technicalSpecs.Adresse}
                          </p>
                        )}
                      </div>

                      <div className="p-4 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E17] border border-[#17231D]/10 dark:border-white/10 space-y-1">
                        <div className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537] flex items-center gap-1.5">
                          <Ticket className="w-4 h-4" />
                          <span>Placement &amp; Capacité</span>
                        </div>
                        <p className="text-sm text-[#17231D] dark:text-white">
                          {activeEvent.technicalSpecs?.['Contrôle d’accès'] ||
                            'Placement mixte assis numéroté (VIP/Diamant) et zone Standard libre'}
                        </p>
                        {activeEvent.technicalSpecs?.Capacité && (
                          <p className="text-xs text-[#5B675F] dark:text-[#A9B5AD]">
                            {activeEvent.technicalSpecs.Capacité}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Obtention des billets */}
                  <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
                    <h4 className="font-display text-lg font-bold text-[#17231D] dark:text-white">
                      Obtention des billets
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex items-start gap-3">
                        <QrCode className="w-5 h-5 text-[#113B2B] dark:text-[#D4A537] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-[#17231D] dark:text-white">
                            E-ticket : billet électronique PDF + QR Code chiffré (Gratuit)
                          </div>
                          <p className="text-xs text-[#5B675F] dark:text-[#A9B5AD]">
                            Vos billets officiels signés avec QR Code sont disponibles immédiatement après confirmation dans « Mon compte » et téléchargeables en PDF.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Smartphone className="w-5 h-5 text-[#113B2B] dark:text-[#D4A537] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-[#17231D] dark:text-white">
                            M-ticket : billet électronique sur smartphone (Gratuit)
                          </div>
                          <p className="text-xs text-[#5B675F] dark:text-[#A9B5AD]">
                            Présentez votre billet numérique depuis l’application ou le navigateur mobile à l’entrée de l’événement.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Modes de paiement acceptés */}
                  <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
                    <h4 className="font-display text-lg font-bold text-[#17231D] dark:text-white">
                      Modes de paiement acceptés
                    </h4>
                    {activePaymentMethods.length === 0 ? (
                      <p className="text-xs text-[#5B675F] dark:text-[#A9B5AD]">
                        Moyens de paiement configurables dans l’espace Administrateur.
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        {activePaymentMethods.map((pm) => (
                          <div
                            key={pm.id}
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FAF9F5] dark:bg-[#0F1E17] border border-[#17231D]/12 dark:border-white/12 text-xs font-semibold text-[#17231D] dark:text-white"
                          >
                            <PaymentBrandLogo shortCode={pm.shortCode} />
                            <span>{pm.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Explorez plus d'événements */}
                  {eventItems.length > 1 && (
                    <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
                      <h4 className="font-display text-lg font-bold text-[#17231D] dark:text-white">
                        Explorez plus d&apos;événements
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {eventItems
                          .filter((e) => e.id !== activeEvent.id)
                          .slice(0, 4)
                          .map((other) => (
                            <button
                              key={other.id}
                              type="button"
                              onClick={() => handleSelectEvent(other.id)}
                              className="p-3.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E17] border border-[#17231D]/12 dark:border-white/12 hover:border-[#D4A537] text-left cursor-pointer transition-colors"
                            >
                              <div className="text-xs font-semibold text-[#D4A537]">
                                {other.versionOrYear}
                              </div>
                              <div className="text-sm font-bold text-[#17231D] dark:text-white truncate">
                                {other.title}
                              </div>
                              <div className="text-xs text-[#5B675F] dark:text-[#A9B5AD] truncate">
                                Dès {formatStorePrice(other.priceUsd, system.defaultCurrency)}
                              </div>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Barre d'action principale façon billetterie : Choisir ses places + Assurance annulation */}
              <div className="pt-5 border-t border-[#17231D]/12 dark:border-white/12 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode('seat-picker')}
                  className="flex-1 min-h-[48px] px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-md transition-colors"
                >
                  <Ticket className="w-5 h-5" />
                  <span>Choisir ses places</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInsuranceModalOpen(true)}
                  className="min-h-[48px] px-5 py-3 rounded-lg border border-[#17231D]/20 dark:border-white/25 hover:border-[#D4A537] text-[#17231D] dark:text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#113B2B] dark:text-[#D4A537]" />
                  <span>Assurance annulation &amp; Garantie</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('product-detail', { itemId: activeEvent.id })}
                  className="min-h-[48px] px-4 py-3 rounded-lg border border-[#17231D]/20 dark:border-white/25 text-xs font-semibold text-[#4F5B53] dark:text-[#C2CCC5] hover:text-[#17231D] dark:hover:text-white cursor-pointer"
                >
                  Fiche technique complète
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Espace Avis, Commentaires & Appréciations Clients (lié à l'événement / branche Événement) */}
        <ClientReviewsSpace
          branch="evenement"
          itemId={activeEvent?.id}
          itemTitle={activeEvent?.title}
          heading="Espace avis, commentaires & appréciations clients"
          subtitle="Consultez les retours des participants et laissez votre appréciation sur nos événements et la billetterie Himara Événement."
          defaultAuthorName={defaultAuthorName}
          orders={orders}
          isAdmin={isAdmin}
          adminSessionToken={adminSessionToken}
        />

        {/* Bloc Règlement & Contrat 7 % Himara Événement */}
        <div className="rounded-2xl bg-[#071813] text-white border border-[#D4A537]/45 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#D4A537] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              <span>{regSpec.receiptHeader}</span>
            </div>
            <p className="text-xs text-[#DCE3DC] max-w-2xl">{regSpec.regulationSummary}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('legal', { legalSlug: regSpec.contractSlug })}
            className="min-h-[42px] px-4 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#17231D] text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>Lire le contrat Événement (7 %)</span>
          </button>
        </div>
      </div>

      {/* Modal Assurance Annulation & Garantie Billet */}
      {insuranceModalOpen && activeEvent && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#13201A] border border-[#17231D]/15 dark:border-white/15 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#17231D] dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <span>Assurance annulation &amp; Garantie Billet</span>
              </h3>
              <button
                type="button"
                onClick={() => setInsuranceModalOpen(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg border border-[#17231D]/15 dark:border-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs sm:text-sm text-[#35443B] dark:text-[#DCE3DC] leading-relaxed">
              <p>
                <strong>Politique organisateur :</strong>{' '}
                {activeEvent.technicalSpecs?.['Politique annulation'] ||
                  'Les modalités d’échange ou de remboursement sont applicables selon le règlement officiel Himara Événement et la décision de l’organisateur.'}
              </p>
              <p>
                <strong>Garantie Billet QR Himara Render :</strong> Chaque billet émis possède une signature HMAC unique côté serveur et un justificatif PDF vérifiable à l’entrée afin d’empêcher toute duplication ou fraude.
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setInsuranceModalOpen(false)}
                className="min-h-[42px] px-5 rounded-lg bg-[#113B2B] text-white text-xs font-bold cursor-pointer"
              >
                J’ai compris
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
