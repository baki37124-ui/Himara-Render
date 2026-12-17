import { useState } from 'react';
import { ArrowRight, Bot, Globe, Layers, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { PageRoute } from '../types/himara';

export const HIMARA_TOUR_STORAGE_KEY = 'himara_onboarding_tour_done_v1';

interface OnboardingTourModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: PageRoute) => void;
}

const TOUR_STEPS = [
  {
    title: "Bienvenue sur Himara Render · l'Okapi du monde",
    body: "Une infrastructure souveraine complète : domaines, sites web libres, hébergement sécurisé et 4 branches actives (Himara App's, Kiosque, Événement et Emplois).",
    icon: Sparkles,
    route: 'render-home' as PageRoute,
    cta: 'Explorer Himara Render',
  },
  {
    title: 'Créez votre site librement sans barrière',
    body: "Tout le monde peut concevoir et publier un site sur /#sites/nom ou ouvrir sa vitrine partenaire en quelques clics sans blocage.",
    icon: Globe,
    route: 'render-sites' as PageRoute,
    cta: 'Ouvrir le créateur de sites',
  },
  {
    title: 'Publiez, réagissez et suivez vos revenus',
    body: "Réagissez avec les 6 émotions sur chaque article, publiez vos événements avec un contrat standard à 7 % et gérez vos versements en toute transparence.",
    icon: Layers,
    route: 'event-branch' as PageRoute,
    cta: 'Découvrir les branches',
  },
  {
    title: 'Assistance IA 24/7 (King, Wonder, Boss & Mr Kwiti)',
    body: "Nos assistants connaissent l'ensemble du catalogue, de l'infrastructure et du règlement pour vous guider en français, anglais ou chinois.",
    icon: Bot,
    route: 'help-center' as PageRoute,
    cta: "Aller au Centre d'aide",
  },
];

export function OnboardingTourModal({ open, onClose, onNavigate }: OnboardingTourModalProps) {
  const [stepIndex, setStepIndex] = useState(0);

  if (!open) return null;

  const current = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const Icon = current.icon;
  const isLast = stepIndex >= TOUR_STEPS.length - 1;

  const handleFinish = () => {
    try {
      localStorage.setItem(HIMARA_TOUR_STORAGE_KEY, '1');
    } catch {
      // ignore storage failure
    }
    setStepIndex(0);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Visite guidée Himara Render"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#0A0D1B] text-white border border-[#D4A537]/60 p-6 sm:p-7 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4A537]">
            <ShieldCheck className="w-4 h-4" />
            <span>
              Visite guidée · Étape {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
          </span>
          <button
            type="button"
            onClick={handleFinish}
            aria-label="Passer la visite guidée"
            className="text-xs text-[#9AA6C8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Passer</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#D4A537]/15 border border-[#D4A537]/50 flex items-center justify-center text-[#D4A537]">
            <Icon className="w-5 h-5" />
          </div>
          <h2 className="font-display text-2xl font-bold leading-snug">{current.title}</h2>
          <p className="text-sm text-[#DCE3F5] leading-relaxed">{current.body}</p>
        </div>

        <div className="flex items-center gap-1.5 pt-1">
          {TOUR_STEPS.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex ? 'w-8 bg-[#D4A537]' : 'w-2.5 bg-white/20'
              }`}
            />
          ))}
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              handleFinish();
              onNavigate(current.route);
            }}
            className="min-h-[42px] px-4 rounded-xl border border-white/20 text-xs font-semibold text-[#F0C75A] hover:border-[#D4A537] cursor-pointer"
          >
            {current.cta}
          </button>
          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="min-h-[42px] px-4 rounded-xl border border-white/15 text-xs font-semibold cursor-pointer"
              >
                Précédent
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) handleFinish();
                else setStepIndex((i) => i + 1);
              }}
              className="min-h-[42px] px-5 rounded-xl bg-[#D4A537] text-[#070914] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isLast ? 'Terminer' : 'Suivant'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
