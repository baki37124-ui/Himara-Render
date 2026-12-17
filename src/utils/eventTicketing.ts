import type { EventTicketTier, StoreItem } from '../types/himara';

const DEFAULT_TIER_COLORS: Record<string, { colorHex: string; zoneCode: string }> = {
  vvip: { colorHex: '#C83E6B', zoneCode: 'DIAMANT' },
  diamant: { colorHex: '#C83E6B', zoneCode: 'DIAMANT' },
  vip: { colorHex: '#D4A537', zoneCode: 'OR' },
  or: { colorHex: '#D4A537', zoneCode: 'OR' },
  cat1: { colorHex: '#15803D', zoneCode: 'CAT 1' },
  cat2: { colorHex: '#2563EB', zoneCode: 'CAT 2' },
  cat3: { colorHex: '#7C3AED', zoneCode: 'CAT 3' },
  standard: { colorHex: '#113B2B', zoneCode: 'FOSSE / STD' },
  fosse: { colorHex: '#113B2B', zoneCode: 'FOSSE' },
};

export function buildTierItemId(baseItemId: string, tierId: string): string {
  return `${baseItemId}::tier:${tierId}`;
}

export function parseTierItemId(rawItemId: string): {
  baseItemId: string;
  tierId: string | null;
} {
  const marker = '::tier:';
  const idx = rawItemId.indexOf(marker);
  if (idx === -1) {
    return { baseItemId: rawItemId, tierId: null };
  }
  return {
    baseItemId: rawItemId.slice(0, idx),
    tierId: rawItemId.slice(idx + marker.length) || null,
  };
}

/**
 * Extrait de manière déterministe les catégories de billets (tiers) d'un événement.
 * Utilisé à la fois par l'interface billetterie et par le serveur checkout pour valider les montants.
 */
export function extractEventTicketTiers(
  item: Pick<StoreItem, 'id' | 'priceUsd' | 'technicalSpecs' | 'ticketTiers'>
): EventTicketTier[] {
  if (Array.isArray(item.ticketTiers) && item.ticketTiers.length > 0) {
    return item.ticketTiers.map((t, idx) => ({
      ...t,
      id: t.id || `tier-${idx + 1}`,
      priceUsd: Number.isFinite(Number(t.priceUsd)) ? Math.max(0, Number(t.priceUsd)) : 0,
    }));
  }

  const billetterieRaw = String(item.technicalSpecs?.Billetterie || '').trim();
  const basePrice = Math.max(0, Number(item.priceUsd || 0));

  if (billetterieRaw) {
    const parsed: EventTicketTier[] = [];
    // Supporte les segments séparés par "·" ou "/" ou ";" (ex: "Standard 25 $ · VIP 75 $ · VVIP 180 $")
    const segments = billetterieRaw
      .split(/[·/;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    segments.forEach((seg, idx) => {
      const m = seg.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(?:\$|USD|€)?/i);
      if (m) {
        const rawLabel = m[1].trim();
        const priceVal = Number(m[2].replace(',', '.'));
        if (Number.isFinite(priceVal) && priceVal >= 0) {
          const low = rawLabel.toLowerCase();
          const styleSpec =
            low.includes('vvip') || low.includes('diamant')
              ? DEFAULT_TIER_COLORS.vvip
              : low.includes('vip') || low.includes('or')
                ? DEFAULT_TIER_COLORS.vip
                : low.includes('cat 1') || low.includes('catégorie 1')
                  ? DEFAULT_TIER_COLORS.cat1
                  : low.includes('cat 2') || low.includes('catégorie 2')
                    ? DEFAULT_TIER_COLORS.cat2
                    : low.includes('cat 3') || low.includes('catégorie 3')
                      ? DEFAULT_TIER_COLORS.cat3
                      : DEFAULT_TIER_COLORS.standard;

          const tierId = low
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || `tier-${idx + 1}`;

          parsed.push({
            id: tierId,
            name: `CATÉGORIE ${rawLabel.toUpperCase()}`,
            tariffLabel: 'TARIF NORMAL',
            priceUsd: Number(priceVal.toFixed(2)),
            colorHex: styleSpec.colorHex,
            zoneCode: styleSpec.zoneCode || rawLabel.toUpperCase(),
          });
        }
      }
    });

    if (parsed.length > 0) {
      // S'assurer que l'ordre met les catégories premium en haut (Diamant/VVIP -> Or/VIP -> Standard/Fosse)
      return [...parsed].sort((a, b) => b.priceUsd - a.priceUsd);
    }
  }

  return [
    {
      id: 'normal',
      name: basePrice === 0 ? 'INSCRIPTION GRATUITE' : 'BILLET STANDARD',
      tariffLabel: 'TARIF NORMAL',
      priceUsd: basePrice,
      colorHex: '#113B2B',
      zoneCode: 'ACCÈS GÉNÉRAL',
    },
  ];
}
