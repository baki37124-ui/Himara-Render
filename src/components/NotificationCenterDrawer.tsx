import { Bell, CheckCircle2, Settings, X } from 'lucide-react';
import type { MemberAccountSummary, PageRoute } from '../types/himara';

interface NotificationCenterDrawerProps {
  open: boolean;
  onClose: () => void;
  memberAccount: MemberAccountSummary | null;
  onNavigate: (route: PageRoute) => void;
}

export function NotificationCenterDrawer({
  open,
  onClose,
  memberAccount,
  onNavigate,
}: NotificationCenterDrawerProps) {
  if (!open) return null;

  const notifications = memberAccount?.notifications ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Centre de notifications"
      className="fixed inset-0 z-50 bg-black/60 flex justify-end"
    >
      <div className="w-full max-w-md bg-[#0A0D1B] text-white border-l border-[#D4A537]/40 h-full flex flex-col justify-between p-5 shadow-2xl">
        <div className="space-y-4 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#D4A537]" />
              <span>Notifications ({notifications.length})</span>
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer les notifications"
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {!memberAccount ? (
            <div className="rounded-xl border border-white/15 bg-white/5 p-5 text-xs space-y-3">
              <p className="text-[#DCE3F5]">
                Connectez-vous à votre compte membre ou partenaire pour recevoir vos alertes de ventes, validations et versements.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('account');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#D4A537] text-[#070914] font-bold cursor-pointer"
              >
                Ouvrir Mon compte
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/20 p-6 text-center text-xs text-[#9AA6C8]">
              Aucune notification reçue pour l&apos;instant.
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                    n.read
                      ? 'bg-[#0F1429] border-white/10 text-[#C8D1E6]'
                      : 'bg-[#113B2B]/50 border-[#D4A537]/50 text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#D4A537]" />
                      {n.title}
                    </span>
                    <span className="text-[10px] opacity-70">{n.timestamp}</span>
                  </div>
                  <p className="leading-relaxed opacity-90">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('account');
            }}
            className="min-h-[42px] px-4 rounded-xl border border-white/20 hover:border-[#D4A537] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-[#D4A537]" />
            <span>Préférences &amp; Mes données</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl bg-[#D4A537] text-[#070914] font-bold cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
