// Single source of truth for what a listing costs.
// A price entered per night (features.__rent_mode === 'nuit') is shown and billed exactly as stored;
// only older monthly prices are converted (month ÷ 30, rounded to 500). Mirrors quote_stay in the database.
export type PriceUnit = 'nuit' | 'mois';

type Priced = { price?: number | string | null; price_unit?: string | null; features?: any; __rent_mode?: string } | null | undefined;

export function storedPriceUnit(p: Priced): PriceUnit | undefined {
  const u = (p as any)?.price_unit ?? (p as any)?.features?.__rent_mode ?? (p as any)?.__rent_mode;
  return u === 'nuit' || u === 'mois' ? u : undefined;
}

const legacyNight = (monthly: number) => Math.max(500, Math.round(monthly / 30 / 500) * 500);

/** Price of one night, as shown on cards, the detail page and the booking quote. */
export function nightlyPrice(p: Priced): number {
  const price = Number(p?.price) || 0;
  return storedPriceUnit(p) === 'nuit' ? Math.round(price) : legacyNight(price);
}

/** Monthly figure used by the price filters, whatever unit the listing was saved in. */
export function monthlyEquivalent(p: Priced): number {
  const price = Number(p?.price) || 0;
  return storedPriceUnit(p) === 'nuit' ? price * 30 : price;
}

/** Stored price with its unit, for owner and staff screens. */
export function priceWithUnit(p: Priced, currency = 'FCFA'): string {
  const price = Number(p?.price) || 0;
  return `${price.toLocaleString('fr-FR')} ${currency} / ${storedPriceUnit(p) === 'nuit' ? 'nuit' : 'mois'}`;
}

/** Monthly price saved before the per-night rule → the nightly price to edit. */
export const monthlyToNightly = legacyNight;

export const formatRef = (ref?: string | null) => (ref ? `#${ref}` : '');
