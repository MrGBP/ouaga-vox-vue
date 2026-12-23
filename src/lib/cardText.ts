export type CardSource = { type?: string; parent_id?: string | null; bedrooms?: number | null; bathrooms?: number | null; quartier?: string | null; city?: string | null; country_code?: string | null; country?: string | null };
export type CardLocation = { country_code: string; city: string; quartier: string; city_short_name?: string | null; quartier_short_name?: string | null };

export function cardType(type = '', room = false): string {
  if (room || type.includes('chambre')) return 'Chambre';
  if (type.includes('appart')) return 'Appart';
  if (type.includes('studio')) return 'Studio';
  if (type.includes('maison')) return 'Maison';
  if (type.includes('villa')) return 'Villa';
  if (type.includes('duplex')) return 'Duplex';
  if (type.includes('bureau')) return 'Bureau';
  if (/commercial|magasin/.test(type)) return 'Local';
  return 'Logement';
}

export function cardTitle(p: CardSource): string {
  const type = cardType(p.type, !!p.parent_id);
  const parts = [type];
  if (!['Studio', 'Chambre'].includes(type) && Number(p.bedrooms) > 0) parts.push(`${p.bedrooms} ch`);
  if (Number(p.bathrooms) > 0) parts.push(`${p.bathrooms} sdb`);
  return parts.join(' · ');
}

const same = (a?: string | null, b?: string | null) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
export function cardPlace(p: CardSource, locations: CardLocation[] = []): string {
  const city = (p.city || '').trim();
  const quartier = (p.quartier || '').trim();
  const inCity = locations.filter(l => same(l.country_code, p.country_code || p.country || 'BF') && same(l.city, city));
  const q = inCity.find(l => same(l.quartier, quartier));
  const c = inCity.find(l => l.city_short_name?.trim());
  return [q?.quartier_short_name?.trim() || quartier, c?.city_short_name?.trim() || city].filter(Boolean).join(' · ');
}