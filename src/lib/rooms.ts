// Location par chambre : une chambre est un bien rattaché à son logement (properties.parent_id).
// Le serveur impose l'adresse, le propriétaire, la référence (#BN-1024-A), la validation groupée
// et le blocage croisé des dates ; ce module ne fait que lire, écrire et présenter.
import { supabase } from '@/integrations/supabase/client';
import { addPropertyMediaUrl, listPropertyMedia } from '@/lib/propertiesService';

const db = supabase as any;

export type RentalMode = 'entire' | 'rooms' | 'both';

export const RENTAL_MODES: { value: RentalMode; label: string; hint: string }[] = [
  { value: 'entire', label: 'Logement entier uniquement', hint: 'Le bien se réserve en une seule fois.' },
  { value: 'rooms', label: 'Chambres individuelles uniquement', hint: 'Chaque chambre se réserve séparément.' },
  { value: 'both', label: 'Les deux', hint: 'Le logement entier ou une chambre, selon les dates libres.' },
];

export const BED_TYPES = [
  { value: 'simple', label: 'Lit simple' },
  { value: 'double', label: 'Lit double' },
  { value: 'grand', label: 'Grand lit' },
  { value: 'jumeaux', label: 'Deux lits simples' },
] as const;

export const COOLING = [
  { value: 'clim', label: 'Climatisation' },
  { value: 'ventilateur', label: 'Ventilateur' },
  { value: 'les_deux', label: 'Climatisation et ventilateur' },
] as const;

export type RoomBathroom = 'privative' | 'partagee';
export type RoomCooling = (typeof COOLING)[number]['value'];

export interface RoomDraft { name: string; bed: string; bathroom: RoomBathroom; cooling: RoomCooling; price: number }
export interface Room extends RoomDraft { id: string; ref_code: string | null; images: string[]; admin_status: string }

export const EMPTY_ROOM: RoomDraft = { name: '', bed: 'double', bathroom: 'partagee', cooling: 'ventilateur', price: 0 };

export const bedLabel = (v: string) => BED_TYPES.find(b => b.value === v)?.label ?? 'Lit';
export const coolingLabel = (v: string) => COOLING.find(c => c.value === v)?.label ?? '';
export const bathroomLabel = (v: string) => (v === 'privative' ? 'Salle de bain privée' : 'Salle de bain partagée');

/** Résumé d'une chambre : « Lit double · Salle de bain privée · Climatisation ». */
export const roomSummary = (r: RoomDraft) => [bedLabel(r.bed), bathroomLabel(r.bathroom), coolingLabel(r.cooling)].filter(Boolean).join(' · ');

export function validateRoom(r: RoomDraft): string | null {
  if (r.name.trim().length < 2) return 'Donnez un nom à la chambre.';
  if (!Number.isFinite(r.price) || r.price <= 0) return 'Indiquez le prix par nuitée de la chambre.';
  return null;
}

/** Prix proposé pour le logement entier : la somme des chambres (reste modifiable). */
export const suggestedEntirePrice = (rooms: { price: number }[]) => rooms.reduce((s, r) => s + (Number(r.price) || 0), 0);

/** Nom d'une copie : « Chambre bleue » → « Chambre bleue (copie) », sans dépasser 40 caractères. */
export const duplicateName = (name: string) => `${name.trim().slice(0, 32)} (copie)`;

/**
 * Équipements d'une chambre : les espaces communs du logement sont repris tels quels
 * (décrits une seule fois sur le logement), seules les clés de la chambre changent.
 */
export function roomFeatures(homeFeatures: Record<string, any> | null | undefined, r: RoomDraft): Record<string, any> {
  const shared = Object.fromEntries(Object.entries(homeFeatures ?? {}).filter(([k]) => !k.startsWith('__room') && !k.startsWith('__home')));
  const cooling = r.cooling === 'les_deux' ? ['clim', 'ventilateur'] : [r.cooling];
  return { ...shared, has_ac: cooling.includes('clim'), __room_bed: r.bed, __room_bathroom: r.bathroom, __room_private: cooling };
}

export function rowToRoom(row: any): Room {
  const f = row?.features ?? {};
  const priv: string[] = Array.isArray(f.__room_private) ? f.__room_private : [];
  const cooling: RoomCooling = priv.includes('clim') && priv.includes('ventilateur') ? 'les_deux' : priv.includes('clim') ? 'clim' : 'ventilateur';
  return {
    id: row.id, ref_code: row.ref_code ?? null, images: row.images ?? [], admin_status: row.admin_status,
    name: row.title ?? '', price: Number(row.price) || 0,
    bed: typeof f.__room_bed === 'string' ? f.__room_bed : 'double',
    bathroom: f.__room_bathroom === 'privative' ? 'privative' : 'partagee',
    cooling,
  };
}

export interface HomeForRooms { id: string; title: string; ref_code: string | null; price: number; rental_mode: RentalMode; features: Record<string, any>; admin_status: string; bedrooms: number | null }

export async function fetchHome(homeId: string): Promise<HomeForRooms> {
  const { data, error } = await db.from('properties').select('id,title,ref_code,price,rental_mode,features,admin_status,bedrooms').eq('id', homeId).single();
  if (error) throw new Error(error.message);
  return { ...data, price: Number(data.price) || 0, features: data.features ?? {} };
}

export async function fetchRooms(homeId: string): Promise<Room[]> {
  const { data, error } = await db.from('properties').select('id,title,price,ref_code,images,features,admin_status').eq('parent_id', homeId).order('ref_code');
  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToRoom);
}

export async function saveRoom(home: HomeForRooms, draft: RoomDraft, roomId?: string): Promise<Room> {
  const err = validateRoom(draft);
  if (err) throw new Error(err);
  const payload = { title: draft.name.trim().slice(0, 40), price: Math.round(draft.price), features: roomFeatures(home.features, draft) };
  const q = roomId
    ? db.from('properties').update(payload).eq('id', roomId)
    : db.from('properties').insert({ ...payload, parent_id: home.id, description: '', type: 'chambre_meublee', quartier: '', address: '', latitude: 0, longitude: 0 });
  const { data, error } = await q.select('id,title,price,ref_code,images,features,admin_status').single();
  if (error) throw new Error(error.message);
  return rowToRoom(data);
}

/** Copie une chambre avec ses réglages et ses photos ; la référence suivante est attribuée par le serveur. */
export async function duplicateRoom(home: HomeForRooms, room: Room): Promise<Room> {
  const copy = await saveRoom(home, { ...room, name: duplicateName(room.name) });
  const media = await listPropertyMedia(room.id).catch(() => []);
  for (const m of media as any[]) {
    if (m.kind === 'image' && m.url) await addPropertyMediaUrl(copy.id, m.url, 'image').catch(() => undefined);
  }
  return copy;
}

export async function deleteRoom(roomId: string) {
  const { data, error } = await db.from('properties').delete().eq('id', roomId).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('Suppression impossible.');
}

export async function setRentalMode(homeId: string, mode: RentalMode) {
  const { error } = await db.from('properties').update({ rental_mode: mode }).eq('id', homeId);
  if (error) throw new Error(error.message);
}

export async function setHomePrice(homeId: string, price: number) {
  if (!Number.isFinite(price) || price <= 0) throw new Error('Indiquez un prix par nuitée.');
  const { data, error } = await db.from('properties').select('features').eq('id', homeId).single();
  if (error) throw new Error(error.message);
  const { error: e2 } = await db.from('properties').update({ price: Math.round(price), features: { ...(data.features ?? {}), __rent_mode: 'nuit' } }).eq('id', homeId);
  if (e2) throw new Error(e2.message);
}

/** Chambres publiées d'un logement, pour la fiche publique. */
export async function fetchPublicRooms(homeId: string): Promise<Room[]> {
  const { data } = await db.from('properties').select('id,title,price,ref_code,images,features,admin_status')
    .eq('parent_id', homeId).eq('admin_status', 'published').eq('listed', true).order('ref_code');
  return (data ?? []).map(rowToRoom);
}

/** Logement entier d'une chambre, s'il se réserve aussi en entier. */
export async function fetchPublicHome(homeId: string): Promise<{ id: string; price: number } | null> {
  const { data } = await db.from('properties').select('id,price,features').eq('id', homeId).eq('admin_status', 'published').eq('listed', true).maybeSingle();
  return data ? { id: data.id, price: Number(data.price) || 0 } : null;
}
