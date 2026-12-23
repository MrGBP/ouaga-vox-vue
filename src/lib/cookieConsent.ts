// Choix cookies : gardé 6 mois sur l'appareil. Rien d'optionnel ne s'exécute sans accord.
export type CookieCategory = 'audience' | 'ads';
export interface CookieChoice { audience: boolean; ads: boolean; savedAt: number }

const KEY = 'sapsap_cookie_choice';
export const COOKIE_CHOICE_MS = 183 * 24 * 60 * 60 * 1000; // 6 mois
export const OPEN_COOKIES_EVENT = 'sapsap:open-cookies';

/** Choix encore valable, ou null s'il n'existe pas ou a plus de 6 mois. */
export function parseCookieChoice(raw: string | null, now: number): CookieChoice | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw);
    if (typeof c?.savedAt !== 'number' || now - c.savedAt > COOKIE_CHOICE_MS) return null;
    return { audience: c.audience === true, ads: c.ads === true, savedAt: c.savedAt };
  } catch { return null; }
}

export function readCookieChoice(): CookieChoice | null {
  try { return parseCookieChoice(localStorage.getItem(KEY), Date.now()); } catch { return null; }
}

export function saveCookieChoice(choice: { audience: boolean; ads: boolean }) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...choice, savedAt: Date.now() })); } catch { /* stockage indisponible */ }
}

/** Les cookies nécessaires sont toujours actifs ; les autres demandent un accord en cours de validité. */
export function hasConsent(category: CookieCategory): boolean {
  return readCookieChoice()?.[category] === true;
}

export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN_COOKIES_EVENT));
