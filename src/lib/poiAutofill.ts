// Picks the nearby places pre-filled in the listing form once the neighbourhood is known:
// the closest place of each kind, transport and shops first.
export interface PoiCandidate { id: string; name: string; type: string; latitude: number; longitude: number }

const PRIORITY = ['transport', 'market', 'supermarket', 'pharmacy', 'hospital', 'school', 'bank', 'mosque', 'church', 'restaurant', 'park', 'admin'];
export const AUTO_POI_MAX = 6;
export const AUTO_POI_RADIUS_M = 1200;

export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000, rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function pickNearbyPois<T extends PoiCandidate>(candidates: T[], lat: number, lng: number, max = AUTO_POI_MAX): T[] {
  const nearestByType = new Map<string, { c: T; d: number }>();
  for (const c of candidates) {
    const d = distanceM(lat, lng, c.latitude, c.longitude);
    if (d > AUTO_POI_RADIUS_M) continue;
    const cur = nearestByType.get(c.type);
    if (!cur || d < cur.d) nearestByType.set(c.type, { c, d });
  }
  const rank = (t: string) => { const i = PRIORITY.indexOf(t); return i < 0 ? PRIORITY.length : i; };
  return [...nearestByType.entries()]
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1].d - b[1].d)
    .slice(0, max).map(e => e[1].c);
}

/** Official places come first: an automatic suggestion is kept only for a kind of place the official list lacks nearby. */
export function pickWithOfficial<T extends PoiCandidate>(official: T[], others: T[], lat: number, lng: number, max = AUTO_POI_MAX): T[] {
  const kept = pickNearbyPois(official, lat, lng, max);
  const covered = new Set(kept.map(p => p.type));
  return pickNearbyPois([...kept, ...others.filter(o => !covered.has(o.type))], lat, lng, max);
}
