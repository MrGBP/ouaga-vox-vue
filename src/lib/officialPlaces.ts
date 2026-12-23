// Official neighbourhoods (table `locations`) and official nearby places (`pois` rows without a property),
// managed by administrators and proposed first in the listing form.
import { supabase } from '@/integrations/supabase/client';
import { clearLocationsCache } from '@/lib/locationsService';
import { POI_TYPES } from '@/lib/propertyPoisService';
import { AUTO_POI_RADIUS_M } from '@/lib/poiAutofill';

export interface OfficialQuartier {
  id: string; country_code: string; country_name: string; city: string; quartier: string;
  commune: string | null; arrondissement: number | null; lat: number | null; lng: number | null; active: boolean;
  city_short_name: string; quartier_short_name: string;
}
export interface OfficialPoi { id: string; name: string; type: string; quartier: string; latitude: number; longitude: number }
export interface UnlistedQuartier { country_code: string; city: string; quartier: string; listings: number; lat: number; lng: number }

const PAGE = 1000;
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length === 0 || data.length < PAGE) return rows;
  }
}

// Older official places use French category keys; the form and public pages use these ones.
const LEGACY_TYPE: Record<string, string> = {
  ecole: 'school', universite: 'school', marche: 'market', hopital: 'hospital',
  banque: 'bank', parc: 'park', gym: 'park', maquis: 'restaurant',
};
export const formPoiType = (type: string): string | null => {
  const t = LEGACY_TYPE[type] ?? type;
  return POI_TYPES.some(p => p.value === t) ? t : null;
};
export const poiTypeLabel = (type: string) => {
  const t = POI_TYPES.find(p => p.value === (LEGACY_TYPE[type] ?? type));
  return t ? `${t.emoji} ${t.label}` : '📍 Autre';
};

const same = (a?: string | null, b?: string | null) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

export function listOfficialQuartiers(): Promise<OfficialQuartier[]> {
  return readAll<OfficialQuartier>((from, to) => supabase.from('locations')
    .select('id,country_code,country_name,city,quartier,commune,arrondissement,lat,lng,active,city_short_name,quartier_short_name')
    .order('country_code').order('city').order('quartier').order('id').range(from, to));
}

export type QuartierInput = Pick<OfficialQuartier, 'country_code' | 'country_name' | 'city' | 'quartier' | 'arrondissement' | 'lat' | 'lng'> & { quartier_short_name?: string };

export async function addOfficialQuartier(input: QuartierInput): Promise<void> {
  const { error } = await supabase.from('locations').insert({ ...input, city: input.city.trim(), quartier: input.quartier.trim(), active: true });
  clearLocationsCache();
  if (error) throw new Error(error.code === '23505' ? 'Ce quartier existe déjà dans cette ville.' : error.message);
}
export async function updateOfficialQuartier(id: string, patch: Partial<Pick<OfficialQuartier, 'quartier' | 'arrondissement' | 'lat' | 'lng' | 'active' | 'quartier_short_name' | 'city_short_name'>>): Promise<void> {
  const { error } = await supabase.from('locations').update(patch).eq('id', id);
  clearLocationsCache();
  if (error) throw new Error(error.code === '23505' ? 'Ce quartier existe déjà dans cette ville.' : error.message);
}
export async function deleteOfficialQuartier(id: string): Promise<void> {
  const { error } = await supabase.from('locations').delete().eq('id', id);
  clearLocationsCache();
  if (error) throw error;
}

export function listOfficialPois(): Promise<OfficialPoi[]> {
  return readAll<OfficialPoi>((from, to) => supabase.from('pois')
    .select('id,name,type,quartier,latitude,longitude').is('property_id', null)
    .order('quartier').order('name').order('id').range(from, to) as any);
}
export type OfficialPoiInput = Omit<OfficialPoi, 'id'>;
export async function addOfficialPoi(input: OfficialPoiInput): Promise<void> {
  const { error } = await supabase.from('pois').insert({ ...input, name: input.name.trim(), property_id: null });
  if (error) throw error;
}
export async function updateOfficialPoi(id: string, patch: Partial<OfficialPoiInput>): Promise<void> {
  const { error } = await supabase.from('pois').update(patch).eq('id', id).is('property_id', null);
  if (error) throw error;
}
export async function deleteOfficialPoi(id: string): Promise<void> {
  const { error } = await supabase.from('pois').delete().eq('id', id).is('property_id', null);
  if (error) throw error;
}

/** Official places around a point, proposed before the automatic map suggestions. */
export async function fetchOfficialPoisNear(lat: number, lng: number, radiusM = AUTO_POI_RADIUS_M): Promise<OfficialPoi[]> {
  const dLat = radiusM / 111000;
  const dLng = radiusM / (111000 * Math.cos((lat * Math.PI) / 180));
  const { data, error } = await supabase.from('pois')
    .select('id,name,type,quartier,latitude,longitude').is('property_id', null)
    .gte('latitude', lat - dLat).lte('latitude', lat + dLat)
    .gte('longitude', lng - dLng).lte('longitude', lng + dLng).limit(200);
  if (error) throw error;
  return (data ?? []).map(p => ({ ...p, latitude: Number(p.latitude), longitude: Number(p.longitude) })) as OfficialPoi[];
}

/** Neighbourhood names typed with « Autre » on listings, absent from the official list. */
export function findUnlistedQuartiers(
  listings: Array<{ country_code: string | null; city: string | null; quartier: string | null; latitude: number | string | null; longitude: number | string | null }>,
  official: Array<Pick<OfficialQuartier, 'country_code' | 'city' | 'quartier'>>,
): UnlistedQuartier[] {
  const found = new Map<string, UnlistedQuartier>();
  for (const l of listings) {
    const quartier = (l.quartier ?? '').trim();
    if (!quartier) continue;
    const cc = (l.country_code ?? 'BF').toUpperCase();
    const known = official.some(o => o.country_code === cc && same(o.quartier, quartier) && (!l.city || same(o.city, l.city)));
    if (known) continue;
    const key = `${cc}|${(l.city ?? '').toLowerCase()}|${quartier.toLowerCase()}`;
    const cur = found.get(key);
    if (cur) cur.listings += 1;
    else found.set(key, { country_code: cc, city: (l.city ?? '').trim(), quartier, listings: 1, lat: Number(l.latitude), lng: Number(l.longitude) });
  }
  return [...found.values()].sort((a, b) => b.listings - a.listings || a.quartier.localeCompare(b.quartier));
}

export async function listUnlistedQuartiers(official: OfficialQuartier[]): Promise<UnlistedQuartier[]> {
  const listings = await readAll<any>((from, to) => supabase.from('properties')
    .select('id,country_code,city,quartier,latitude,longitude').order('id').range(from, to));
  return findUnlistedQuartiers(listings, official);
}
