// Titre public d'un bien : généré à partir du type, des chambres et du quartier,
// pour que cartes et fiches affichent toutes le même libellé court.
import { getTypeLabel } from '@/lib/mockData';

export const SHORT_NAME_MAX = 40;

type TitleSource = { parent_id?: string | null; home_type?: string | null; home_bedrooms?: number | null; type?: string | null; bedrooms?: number | null; quartier?: string | null; city?: string | null; title?: string | null; ref_code?: string | null; id?: string };

/** « Villa meublée · 3 chambres · Koulouba » */
export function listingTitle(p: TitleSource): string {
  if (p.parent_id) {
    // Chambre d'un logement loué par chambre : « Chambre dans une maison de 3 chambres · Koulouba »
    const n = Number(p.home_bedrooms);
    const home = /appart|studio|duplex/.test(p.home_type || '') ? 'un appartement' : 'une maison';
    const head = Number.isFinite(n) && n > 1 ? `Chambre dans ${home} de ${n} chambres` : `Chambre dans ${home}`;
    return [head, (p.quartier || '').trim()].filter(Boolean).join(' · ');
  }
  const parts = [getTypeLabel(p.type || '') || 'Logement'];
  const beds = Number(p.bedrooms);
  if (Number.isFinite(beds) && beds > 0 && p.type !== 'chambre_meublee') parts.push(`${beds} chambre${beds > 1 ? 's' : ''}`);
  const quartier = (p.quartier || '').trim();
  if (quartier) parts.push(quartier);
  return parts.join(' · ');
}

/** « Koulouba, Ouagadougou » — sans répéter la ville quand le quartier la contient déjà. */
export function listingPlace(p: TitleSource): string {
  const quartier = (p.quartier || '').trim();
  const city = (p.city || '').trim();
  if (!city || quartier.toLowerCase().includes(city.toLowerCase())) return quartier || city;
  return quartier ? `${quartier}, ${city}` : city;
}

/** Nom court choisi par le propriétaire, seulement s'il apporte quelque chose au titre généré. */
export function listingShortName(p: TitleSource): string | null {
  const name = (p.title || '').trim();
  if (!name || name.toLowerCase() === listingTitle(p).toLowerCase()) return null;
  return name;
}

/** Lien court de partage : /b/BN-1024 (repli sur l'adresse complète sans référence). */
export function listingShareUrl(p: TitleSource, origin: string): string {
  const ref = (p.ref_code || '').trim().replace(/^#/, '').toUpperCase();
  return ref ? `${origin}/b/${ref}` : `${origin}/bien/${p.id}`;
}

/** « bn-1024 », « #BN1024 » → « BN-1024 » ; null si ce n'est pas une référence. */
export function normalizeRefCode(raw: string | undefined): string | null {
  const m = (raw || '').trim().toUpperCase().replace(/^#/, '').match(/^([A-Z]{2})-?(\d{3,8})(?:-?([A-Z]))?$/);
  return m ? `${m[1]}-${m[2]}${m[3] ? `-${m[3]}` : ''}` : null;
}
