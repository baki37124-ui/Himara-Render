import { useState } from 'react';
import { ArrowUp, Check, Copy, ChevronDown, Link2, Minus, Plus } from 'lucide-react';
import { isHapticsEnabled, setHapticsEnabled } from '../utils/haptics';
import type {
  LegalPageContent,
  PageRoute,
  SocialNetworkConfig,
  SystemConfig,
} from '../types/himara';
import { HIMARA_LOGO_PATH } from '../data/himaraInitialData';
import {
  INTERNATIONAL_LANGUAGES,
  NATIONAL_DRC_LANGUAGES,
  OFFICIAL_BOUTIQUE_URL,
} from '../data/globalLanguagesAndCountries';
import { BRANCH_REGULATION_SPECS } from '../data/himaraLegalCharter';
import {
  copyTextSafely,
  getLiveBoutiqueUrl,
  sanitizeExternalUrl,
} from '../utils/himaraHelpers';
import { ResilientImage } from './ResilientImage';
import { SocialBrandIcon } from './SocialBrandIcon';

interface SiteFooterProps {
  system: SystemConfig;
  socialNetworks: SocialNetworkConfig[];
  legalPages: LegalPageContent[];
  isRenderSurface?: boolean;
  brandLabelOverride?: string;
  onNavigate: (
    route: PageRoute,
    opts?: { legalSlug?: string; jobsTab?: 'browse' | 'publish' | 'apply' }
  ) => void;
  onChangeCurrency: (currency: SystemConfig['defaultCurrency']) => void;
  onChangeLanguage: (language: SystemConfig['defaultLanguage']) => void;
  onOpenServerConfig?: () => void;
  onOpenTour?: () => void;
  onOpenFeedback?: () => void;
}

export function SiteFooter({
  system,
  socialNetworks,
  legalPages,
  brandLabelOverride,
  onNavigate,
  onChangeCurrency,
  onChangeLanguage,
  onOpenServerConfig,
  onOpenTour,
  onOpenFeedback,
}: SiteFooterProps) {
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [hapticsOn, setHapticsOn] = useState<boolean>(() => isHapticsEnabled());
  const liveUrl = getLiveBoutiqueUrl(OFFICIAL_BOUTIQUE_URL);

  const footerGroups: {
    id: string;
    title: string;
    links: {
      label: string;
      route: PageRoute;
      legalSlug?: string;
      jobsTab?: 'browse' | 'publish' | 'apply';
    }[];
  }[] = [
    {
      id: 'render',
      title: 'Himara Render',
      links: [
        { label: 'Accueil Himara Render', route: 'render-home' },
        { label: 'Domaines', route: 'render-domains' },
        { label: 'E-mail professionnel', route: 'render-email' },
        { label: 'Créateur de sites', route: 'render-sites' },
        { label: 'Hébergement & SSL', route: 'render-hosting' },
        { label: 'Sécurité', route: 'render-security' },
        { label: 'Tarifs', route: 'render-pricing' },
      ],
    },
    {
      id: 'branches',
      title: 'Branches Himara Render',
      links: [
        { label: "Himara App's (#apps)", route: 'render-apps' },
        { label: 'Himara Kiosque (#kiosque)', route: 'kiosque-branch' },
        { label: 'Himara Événement (#evenement)', route: 'event-branch' },
        { label: 'Himara Emplois (#emplois)', route: 'jobs' },
        { label: 'Panier & Paiement', route: 'cart' },
      ],
    },
    {
      id: 'about',
      title: 'À propos de Himara Group',
      links: [
        { label: 'À propos de Himara Render', route: 'about' },
        { label: 'Le fondateur (Fabrice Mwepu)', route: 'founder' },
        { label: 'Contacter Himara', route: 'contact' },
        { label: 'Plan du site', route: 'sitemap' },
        { label: 'Règlement intérieur général', route: 'legal', legalSlug: 'reglement-interieur' },
      ],
    },
    {
      id: 'support',
      title: 'Support technique',
      links: [
        { label: "Centre d'aide & Guides", route: 'help-center' },
        { label: 'Questions fréquentes (FAQ)', route: 'faq' },
        { label: 'Politique de remboursement', route: 'legal', legalSlug: 'remboursement' },
      ],
    },
    {
      id: 'resources',
      title: 'Ressources & Publication',
      links: [
        { label: 'Publier une application', route: 'publish-app' },
        { label: 'Publier un livre ou un article', route: 'publish-kiosque' },
        { label: 'Publier un événement', route: 'publish-event' },
        { label: 'Publier une offre d’emploi', route: 'jobs', jobsTab: 'publish' },
        { label: 'Sécurité des applications', route: 'legal', legalSlug: 'securite-applications' },
      ],
    },
    {
      id: 'partners',
      title: 'Emplois & Partenaires',
      links: [
        { label: 'Offres & Publicité emplois', route: 'jobs', jobsTab: 'browse' },
        { label: 'Postuler à un emploi', route: 'jobs', jobsTab: 'apply' },
        { label: 'Vitrines partenaires', route: 'seller-space' },
        { label: 'Espace développeur', route: 'developer-space' },
        { label: 'Commissions et retraits', route: 'legal', legalSlug: 'commissions-retraits' },
      ],
    },
    {
      id: 'account',
      title: 'Compte & Permanence',
      links: [
        { label: 'Mon compte / Espace client', route: 'account' },
        { label: 'Statut du service (24/7)', route: 'status' },
      ],
    },
  ];

  const enabledSocials = socialNetworks.filter((s) => s.enabled);

  const branchDirectLinks = [
    BRANCH_REGULATION_SPECS.render,
    BRANCH_REGULATION_SPECS.app,
    BRANCH_REGULATION_SPECS.kiosque,
    BRANCH_REGULATION_SPECS.evenement,
    BRANCH_REGULATION_SPECS.emplois,
  ];

  const handleCopyUrl = async (key: string, url: string) => {
    const ok = await copyTextSafely(url);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  return (
    <footer className="relative overflow-hidden bg-[#050606] text-[#F2F2EE] border-t border-[#D4A537]/40 mb-14 lg:mb-0">
      {/* Fond vidéo + Okapi subtil */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          src="/assets/aistudio/images__47__91063d30.jpeg"
          alt=""
          className="w-full h-full object-cover object-[55%_28%] opacity-35 scale-105 himara-ken-burns"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,5,5,0.84) 0%, rgba(5,6,6,0.52) 48%, rgba(3,4,4,0.92) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-[1360px] mx-auto px-5 md:px-8 pt-6 pb-10 space-y-6">
        {/* Raccourcis branches Himara Render (liens masqués derrière symbole de lien) */}
        <div className="rounded-xl bg-black/45 border border-[#D4A537]/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4A537]">
            Accès rapide Himara Render :
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {branchDirectLinks.map((br) => {
              const fullUrl = `${liveUrl.replace(/\/$/, '')}/${br.hashPath}`;
              return (
                <div
                  key={br.branchId}
                  className="inline-flex items-center rounded-lg bg-[#0A131C] border border-white/15 text-[11px] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(br.route)}
                    title={`Ouvrir ${br.branchName}`}
                    className="px-2.5 py-1.5 text-white hover:text-[#D4A537] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{br.branchName}</span>
                    <Link2 className="w-3 h-3 text-[#D4A537]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(br.branchId, fullUrl)}
                    title={`Copier le lien ${br.branchName}`}
                    aria-label={`Copier le lien ${br.branchName}`}
                    className="px-2 py-1.5 border-l border-white/10 text-[#D4A537] hover:bg-white/10 cursor-pointer"
                  >
                    {copiedKey === br.branchId ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Expandable Accordion Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-x-5 gap-y-1">
          {footerGroups.map((group) => {
            const isOpen = openSection === group.id;
            return (
              <div key={group.id} className="border-b border-white/10 lg:border-none py-2.5 lg:py-0">
                <button
                  type="button"
                  onClick={() => setOpenSection(isOpen ? null : group.id)}
                  className="w-full flex items-center justify-between text-left text-sm font-semibold text-white py-1 cursor-pointer lg:cursor-default"
                  aria-expanded={isOpen}
                >
                  <span>{group.title}</span>
                  <span className="lg:hidden text-white/80">
                    {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </span>
                </button>
                <ul className={`mt-2 space-y-1.5 text-xs text-[#B8C0BA] ${isOpen ? 'block' : 'hidden lg:block'}`}>
                  {group.links.map((lnk) => (
                    <li key={lnk.label}>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(lnk.route, {
                            legalSlug: lnk.legalSlug,
                            jobsTab: lnk.jobsTab,
                          })
                        }
                        className="hover:text-[#D4A537] transition-colors text-left cursor-pointer"
                      >
                        {lnk.label}
                      </button>
                    </li>
                  ))}
                  {group.id === 'account' && onOpenServerConfig && (
                    <li>
                      <button
                        type="button"
                        onClick={onOpenServerConfig}
                        className="hover:text-[#D4A537] transition-colors text-left cursor-pointer"
                      >
                        Serveur API HTTPS (APK / 24/7)
                      </button>
                    </li>
                  )}
                  {group.id === 'account' && (
                    <li>
                      <button
                        type="button"
                        onClick={() => window.dispatchEvent(new Event('himara:open-cookie-prefs'))}
                        className="hover:text-[#D4A537] transition-colors text-left cursor-pointer"
                      >
                        Préférences cookies
                      </button>
                    </li>
                  )}
                  {group.id === 'account' && onOpenTour && (
                    <li>
                      <button
                        type="button"
                        onClick={onOpenTour}
                        className="hover:text-[#D4A537] transition-colors text-left cursor-pointer"
                      >
                        Visite guidée (Tour)
                      </button>
                    </li>
                  )}
                  {group.id === 'support' && onOpenFeedback && (
                    <li>
                      <button
                        type="button"
                        onClick={onOpenFeedback}
                        className="hover:text-[#D4A537] transition-colors text-left cursor-pointer"
                      >
                        Donner votre avis
                      </button>
                    </li>
                  )}
                  {group.id === 'account' && (
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !hapticsOn;
                          setHapticsEnabled(next);
                          setHapticsOn(next);
                        }}
                        className="hover:text-[#D4A537] transition-colors text-left cursor-pointer"
                      >
                        Vibrations subtiles : {hapticsOn ? 'Activées' : 'Désactivées'}
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Brand Mark & Official Portal Contact Link */}
        <div className="pt-2 border-b border-white/20 pb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ResilientImage
              src={HIMARA_LOGO_PATH}
              alt="Logo Himara Group"
              fallbackTitle="H"
              className="w-10 h-10 rounded-full object-cover border border-[#D4A537]/60 shrink-0"
            />
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-white block leading-tight">
                {brandLabelOverride || 'Himara Render'}
              </span>
              <span className="text-xs font-medium tracking-wide text-[#D4A537] block mt-0.5">
                l&apos;Okapi du monde
              </span>
            </div>
          </div>
          <div className="text-xs text-[#B8C0BA] flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Support : himaragroup01@gmail.com</span>
            {liveUrl && (
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Ouvrir le portail Himara Render"
                aria-label="Ouvrir le portail Himara Render"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#D4A537]/50 text-[#D4A537] hover:bg-[#D4A537] hover:text-[#050606] transition-colors"
              >
                <Link2 className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => void handleCopyUrl('main', liveUrl)}
              title="Copier le lien du site"
              aria-label="Copier le lien du site"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-white/20 text-[#D4A537] hover:border-[#D4A537] cursor-pointer transition-colors"
            >
              {copiedKey === 'main' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Language, Currency & Crisp Social Icons Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-white">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <span className="sr-only">Langue</span>
              <select
                value={system.defaultLanguage}
                onChange={(e) =>
                  onChangeLanguage(e.target.value as SystemConfig['defaultLanguage'])
                }
                aria-label="Choisir la langue"
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer pr-1"
              >
                <optgroup label="Langues nationales (RD Congo)" className="bg-[#111312] text-[#D4A537]">
                  <option value="Français" className="bg-[#111312] text-white">
                    RD Congo - Français
                  </option>
                  {NATIONAL_DRC_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang} className="bg-[#111312] text-white">
                      RD Congo - {lang}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Grandes langues internationales" className="bg-[#111312] text-[#D4A537]">
                  {INTERNATIONAL_LANGUAGES.filter((l) => l !== 'Français').map((lang) => (
                    <option key={lang} value={lang} className="bg-[#111312] text-white">
                      Monde - {lang}
                    </option>
                  ))}
                </optgroup>
              </select>
              <ChevronDown className="w-3.5 h-3.5 opacity-75 pointer-events-none" />
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <span className="sr-only">Devise</span>
              <select
                value={system.defaultCurrency}
                onChange={(e) =>
                  onChangeCurrency(e.target.value as SystemConfig['defaultCurrency'])
                }
                aria-label="Choisir la devise"
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer pr-1"
              >
                <option value="USD ($)" className="bg-[#111312] text-white">
                  USD $
                </option>
                <option value="CDF (FC)" className="bg-[#111312] text-white">
                  CDF (FC)
                </option>
                <option value="EUR (€)" className="bg-[#111312] text-white">
                  EUR €
                </option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 opacity-75 pointer-events-none" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {enabledSocials.map((social) => {
              const safeHref = sanitizeExternalUrl(social.url);
              if (!safeHref) return null;
              return (
                <a
                  key={social.id}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${social.name} (${social.handle})`}
                  title={`${social.name} · ${social.handle}`}
                  className="text-white hover:text-[#D4A537] transition-colors"
                >
                  <SocialBrandIcon id={social.id} shortCode={social.shortCode} className="w-6 h-6" />
                </a>
              );
            })}
          </div>
        </div>

        {/* Legal Links & Copyright Notice */}
        <div className="pt-2 border-t border-white/10 space-y-4 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-[11px] font-medium text-[#E0E4E1]">
              {legalPages.slice(0, 10).map((link) => (
                <button
                  key={link.slug}
                  type="button"
                  onClick={() => onNavigate('legal', { legalSlug: link.slug })}
                  className="hover:text-[#D4A537] transition-colors cursor-pointer"
                >
                  {link.title}
                </button>
              ))}
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('himara:open-cookie-prefs'))}
                className="hover:text-[#D4A537] transition-colors cursor-pointer"
              >
                Préférences cookies
              </button>
            </div>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-[11px] font-semibold text-[#D4A537] hover:bg-white/10 cursor-pointer shrink-0 mx-auto sm:mx-0"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Haut de page</span>
            </button>
          </div>

          <p className="text-[11px] text-[#9EA7A1] leading-relaxed max-w-4xl">
            {system.footerCopyright}. Tous droits réservés.{' '}
            <strong className="text-white">Himara Render</strong> (domaines, sites web, e-mails pro,
            hébergement et SSL) est l&apos;infrastructure officielle de{' '}
            <strong className="text-white">Himara Group</strong>, intégrant directement quatre
            branches : <strong className="text-white">Himara App&apos;s</strong>,{' '}
            <strong className="text-white">Himara Kiosque</strong>,{' '}
            <strong className="text-white">Himara Événement</strong> et{' '}
            <strong className="text-white">Himara Emplois</strong>. En utilisant nos services,
            vous acceptez nos{' '}
            <button
              type="button"
              onClick={() => onNavigate('legal', { legalSlug: 'reglement-interieur' })}
              className="text-[#D4A537] underline cursor-pointer"
            >
              Règlement intérieur général
            </button>{' '}
            et{' '}
            <button
              type="button"
              onClick={() => onNavigate('legal', { legalSlug: 'contrat-achat-vente' })}
              className="text-[#D4A537] underline cursor-pointer"
            >
              Contrats d&apos;achat et de vente
            </button>
            .
          </p>
        </div>
      </div>
    </footer>
  );
}
