// Profil hôte, règles de séjour et forfaits à l'heure.
// Les règles effectives d'un bien (propres au bien, sinon celles de l'hôte) sont résolues par get_stay_rules ;
// le minimum de nuits et les forfaits sont contrôlés par create_reservation_hold / create_hourly_hold.
import { supabase } from '@/integrations/supabase/client';

const db = supabase as any;

export interface HostProfile {
  quality: 'owner' | 'manager';
  momo_operator: 'orange' | 'moov' | null;
  momo_number: string | null;
  default_min_nights: number;
  default_check_in: string;
  default_check_out: string;
  house_rules: string | null;
  hourly_enabled: boolean;
}

export const DEFAULT_HOST_PROFILE: HostProfile = {
  quality: 'owner', momo_operator: null, momo_number: null,
  default_min_nights: 1, default_check_in: '14:00', default_check_out: '11:00', house_rules: null, hourly_enabled: false,
};

export const HOST_QUALITIES = [{ value: 'owner', label: 'Propriétaire' }, { value: 'manager', label: 'Gérant' }] as const;
export const MOMO_OPERATORS = [{ value: 'orange', label: 'Orange Money' }, { value: 'moov', label: 'Moov Money' }] as const;

const hhmm = (t: any, fallback: string) => (typeof t === 'string' && t.length >= 5 ? t.slice(0, 5) : fallback);

export async function getHostProfile(userId: string): Promise<HostProfile> {
  const { data, error } = await db.from('host_profiles').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return DEFAULT_HOST_PROFILE;
  return { ...DEFAULT_HOST_PROFILE, ...data, default_check_in: hhmm(data.default_check_in, '14:00'), default_check_out: hhmm(data.default_check_out, '11:00') };
}

export function validateHostProfile(p: Pick<HostProfile, 'momo_operator' | 'momo_number' | 'default_min_nights' | 'house_rules'>): string | null {
  const digits = (p.momo_number ?? '').replace(/\D/g, '');
  if (digits && digits.length < 8) return 'Le numéro Mobile Money doit contenir au moins 8 chiffres.';
  if (digits && !p.momo_operator) return 'Choisissez l’opérateur Mobile Money.';
  if (!Number.isInteger(p.default_min_nights) || p.default_min_nights < 1 || p.default_min_nights > 90) return 'Le minimum de nuits doit être compris entre 1 et 90.';
  if ((p.house_rules ?? '').length > 2000) return 'Le règlement ne doit pas dépasser 2000 caractères.';
  return null;
}

export async function saveHostProfile(userId: string, patch: Partial<Omit<HostProfile, 'hourly_enabled'>>) {
  const { error } = await db.from('host_profiles').upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}

export interface StayRules { min_nights: number; check_in_time: string; check_out_time: string; house_rules: string | null; custom: boolean }

export async function getStayRules(propertyId: string): Promise<StayRules | null> {
  const { data, error } = await db.rpc('get_stay_rules', { _property_id: propertyId });
  if (error) return null;
  const r = Array.isArray(data) ? data[0] : data;
  if (!r) return null;
  return { min_nights: Number(r.min_nights) || 1, check_in_time: hhmm(r.check_in_time, '14:00'), check_out_time: hhmm(r.check_out_time, '11:00'), house_rules: r.house_rules ?? null, custom: !!r.custom };
}

/** « Séjour minimum : 2 nuits · arrivée dès 14:00 · départ avant 11:00 » */
export function rulesSummary(r: Pick<StayRules, 'min_nights' | 'check_in_time' | 'check_out_time'>): string {
  const parts = [`arrivée dès ${r.check_in_time}`, `départ avant ${r.check_out_time}`];
  if (r.min_nights > 1) parts.unshift(`séjour minimum : ${r.min_nights} nuits`);
  const s = parts.join(' · ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Biens qui suivent les règles par défaut (les autres ont des « Règles propres à ce bien »). */
export function splitByCustomRules<T extends { id: string }>(props: T[], customIds: Iterable<string>) {
  const custom = new Set(customIds);
  return { concerned: props.filter(p => !custom.has(p.id)), excluded: props.filter(p => custom.has(p.id)) };
}

export async function fetchCustomRuleIds(propertyIds: string[]): Promise<string[]> {
  if (!propertyIds.length) return [];
  const { data } = await db.from('property_calendar_rules').select('property_id').in('property_id', propertyIds).eq('custom_rules', true);
  return (data ?? []).map((r: any) => r.property_id);
}

export const STATUS_GROUPS = [
  { key: 'published', label: 'Publié' }, { key: 'pending', label: 'En attente' }, { key: 'rejected', label: 'Refusé' },
  { key: 'paused', label: 'Masqué' }, { key: 'inactive', label: 'Brouillon' },
] as const;

/** Nombre de biens par statut, dans l'ordre d'affichage. */
export function statusCounts(props: { admin_status: string }[]) {
  const norm = (s: string) => (s === 'reviewing' ? 'pending' : s === 'corrections' ? 'rejected' : s === 'rented' ? 'paused' : s);
  return STATUS_GROUPS.map(g => ({ ...g, count: props.filter(p => norm(p.admin_status) === g.key).length }));
}

// ── Forfaits à l'heure ──
export interface HourlyPackage { id: string; hours: number; price: number; active?: boolean }

export function validatePackage(hours: number, price: number): string | null {
  if (!Number.isInteger(hours) || hours < 1 || hours > 23) return 'La durée doit être comprise entre 1 et 23 heures.';
  if (!Number.isFinite(price) || price <= 0) return 'Indiquez le prix du forfait.';
  return null;
}

export async function listOwnerPackages(propertyId: string): Promise<HourlyPackage[]> {
  const { data, error } = await db.from('property_hourly_packages').select('id,hours,price,active').eq('property_id', propertyId).order('hours');
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function addPackage(propertyId: string, hours: number, price: number) {
  const err = validatePackage(hours, price);
  if (err) throw new Error(err);
  const { error } = await db.from('property_hourly_packages').insert({ property_id: propertyId, hours, price: Math.round(price) });
  if (error) throw new Error(/duplicate|unique/i.test(error.message) ? `Un forfait de ${hours} h existe déjà pour ce bien.` : /row-level|policy/i.test(error.message) ? 'Les forfaits à l’heure ne sont pas activés sur votre compte.' : error.message);
}

export async function setPackageActive(id: string, active: boolean) {
  const { error } = await db.from('property_hourly_packages').update({ active }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deletePackage(id: string) {
  const { error } = await db.from('property_hourly_packages').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/** Forfaits visibles par le public : bien publié, forfait actif, option activée par l'admin pour l'hôte. */
export async function getPublicPackages(propertyId: string): Promise<HourlyPackage[]> {
  const { data, error } = await db.rpc('get_hourly_packages', { _property_id: propertyId });
  return error ? [] : (data ?? []);
}

export async function createHourlyHold(input: { packageId: string; day: string; arrival: string; name: string; phone: string }) {
  const { data, error } = await db.rpc('create_hourly_hold', { _package_id: input.packageId, _day: input.day, _arrival: input.arrival, _name: input.name, _phone: input.phone, _message: null });
  if (error) throw new Error(error.message);
  return data;
}

export async function adminSetHostHourly(userId: string, enabled: boolean) {
  const { error } = await db.rpc('admin_set_host_hourly', { _user: userId, _enabled: enabled });
  if (error) throw new Error(error.message);
}

export async function adminListHourlyHosts(): Promise<Set<string>> {
  const { data } = await db.from('host_profiles').select('user_id').eq('hourly_enabled', true);
  return new Set((data ?? []).map((r: any) => r.user_id));
}
