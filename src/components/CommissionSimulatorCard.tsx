import { useEffect, useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { safeFetchJson } from '../utils/himaraHelpers';

interface CommissionSimulatorCardProps {
  priceUsd: number;
  branch: 'app' | 'kiosque' | 'evenement' | string;
  commissionRatePercent: number;
  category?: string;
}

interface PreviewBreakdown {
  grossCents: number;
  siteFeeCents: number;
  providerFeeCents: number;
  partnerNetCents: number;
  effectivePercent: number;
  source?: string;
}

function formatCentsUsd(cents: number): string {
  const val = (cents / 100).toFixed(2).replace('.', ',');
  return `${val} $`;
}

export function CommissionSimulatorCard({
  priceUsd,
  branch,
  commissionRatePercent,
  category,
}: CommissionSimulatorCardProps) {
  const safePrice = Number.isFinite(priceUsd) ? Math.max(0, priceUsd) : 0;
  const safePercent = Number.isFinite(commissionRatePercent)
    ? Math.max(0, Math.min(95, commissionRatePercent))
    : branch === 'evenement'
      ? 7
      : 15;

  const fallbackCalc = useMemo<PreviewBreakdown>(() => {
    const grossCents = Math.round(safePrice * 100);
    const siteFeeCents = Math.round((grossCents * safePercent) / 100);
    const partnerNetCents = Math.max(0, grossCents - siteFeeCents);
    return {
      grossCents,
      siteFeeCents,
      providerFeeCents: 0,
      partnerNetCents,
      effectivePercent: safePercent,
    };
  }, [safePrice, safePercent]);

  const [serverCalc, setServerCalc] = useState<PreviewBreakdown | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (safePrice <= 0) {
        if (!cancelled) setServerCalc(null);
        return;
      }
      const res = await safeFetchJson<{
        ok?: boolean;
        grossCents?: number;
        siteFeeCents?: number;
        providerFeeCents?: number;
        partnerNetCents?: number;
        effectiveRatePercent?: number;
        source?: string;
      }>(
        '/api/partner/commission-preview',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            priceUsd: safePrice,
            branch,
            category: category || '',
            commissionRatePercent: safePercent,
          }),
        },
        0
      );
      if (!cancelled && res.ok && typeof res.data?.grossCents === 'number') {
        setServerCalc({
          grossCents: res.data.grossCents,
          siteFeeCents: Number(res.data.siteFeeCents ?? 0),
          providerFeeCents: Number(res.data.providerFeeCents ?? 0),
          partnerNetCents: Number(res.data.partnerNetCents ?? 0),
          effectivePercent: Number(res.data.effectiveRatePercent ?? safePercent),
          source: res.data.source,
        });
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [safePrice, branch, category, safePercent]);

  const active = serverCalc ?? fallbackCalc;

  return (
    <div className="rounded-xl border border-[#D4A537]/50 bg-[#0B2A1E]/95 text-white p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[#D4A537]">
          <Calculator className="w-4 h-4 shrink-0" />
          <span>Aperçu financier transparent avant publication</span>
        </div>
        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/10 text-[#F4F3EB]">
          Taux : {active.effectivePercent} %
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-lg bg-black/35 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#C8D3CC]">Prix de vente</div>
          <div className="font-mono text-sm font-bold text-white tabular-nums mt-0.5">
            {formatCentsUsd(active.grossCents)}
          </div>
        </div>
        <div className="rounded-lg bg-black/35 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#C8D3CC]">
            Commission plateforme ({active.effectivePercent} %)
          </div>
          <div className="font-mono text-sm font-bold text-[#FDE68A] tabular-nums mt-0.5">
            - {formatCentsUsd(active.siteFeeCents)}
          </div>
        </div>
        <div className="rounded-lg bg-[#113B2B] border border-[#D4A537]/60 px-3 py-2">
          <div className="text-[11px] text-[#F0C75A] font-semibold">
            Vous recevez (net estimé)
          </div>
          <div className="font-mono text-sm font-bold text-[#D4A537] tabular-nums mt-0.5">
            {formatCentsUsd(active.partnerNetCents)}
          </div>
        </div>
      </div>

      {active.providerFeeCents > 0 && (
        <p className="text-[11px] text-[#C8D3CC]">
          Frais prestataire paiement configurés : {formatCentsUsd(active.providerFeeCents)}
        </p>
      )}
    </div>
  );
}
