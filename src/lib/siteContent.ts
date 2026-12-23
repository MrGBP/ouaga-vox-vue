// Pages du pied de page, coordonnées de l'entreprise et demandes de contact.
// Une page non publiée n'est jamais liée ni lisible par le public (règle appliquée en base).
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const db = supabase as any;

export interface SiteInfo {
  company_name: string; legal_form: string; rccm: string; ifu: string; head_office: string;
  publisher: string; host: string; phone: string; whatsapp: string; email: string;
  facebook: string; instagram: string; tiktok: string;
}
export const SITE_INFO_FIELDS: Array<{ key: keyof SiteInfo; label: string; group: 'legal' | 'contact' }> = [
  { key: 'company_name', label: 'Raison sociale', group: 'legal' },
  { key: 'legal_form', label: 'Forme juridique', group: 'legal' },
  { key: 'rccm', label: 'RCCM', group: 'legal' },
  { key: 'ifu', label: 'IFU', group: 'legal' },
  { key: 'head_office', label: 'Siège social', group: 'legal' },
  { key: 'publisher', label: 'Responsable de la publication', group: 'legal' },
  { key: 'host', label: 'Hébergeur', group: 'legal' },
  { key: 'phone', label: 'Téléphone', group: 'contact' },
  { key: 'whatsapp', label: 'WhatsApp (avec indicatif)', group: 'contact' },
  { key: 'email', label: 'E-mail de contact', group: 'contact' },
  { key: 'facebook', label: 'Lien Facebook', group: 'contact' },
  { key: 'instagram', label: 'Lien Instagram', group: 'contact' },
  { key: 'tiktok', label: 'Lien TikTok', group: 'contact' },
];
const EMPTY_INFO = Object.fromEntries(SITE_INFO_FIELDS.map(f => [f.key, ''])) as unknown as SiteInfo;

export async function fetchSiteInfo(): Promise<SiteInfo> {
  const { data, error } = await db.from('site_info').select('data').eq('id', 'main').maybeSingle();
  if (error) throw error;
  return { ...EMPTY_INFO, ...(data?.data ?? {}) };
}
export const useSiteInfo = () => useQuery({ queryKey: ['site-info'], queryFn: fetchSiteInfo, staleTime: 5 * 60_000 });
export async function saveSiteInfo(info: SiteInfo) {
  const clean = Object.fromEntries(SITE_INFO_FIELDS.map(f => [f.key, String(info[f.key] ?? '').trim().slice(0, 300)]));
  const { error } = await db.from('site_info').update({ data: clean, updated_at: new Date().toISOString() }).eq('id', 'main');
  if (error) throw error;
}

export function whatsappUrl(number: string, text = ''): string | null {
  const digits = (number || '').replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

// ── Pages ──
export type FooterGroup = 'sapsaphouse' | 'voyageurs' | 'proprietaires' | 'legal';
export interface SitePage {
  slug: string; title: string; content: string; status: 'draft' | 'published';
  footer_group: FooterGroup; sort_order: number; updated_at: string;
}
export interface SitePageVersion { id: string; slug: string; title: string; content: string; status: string; saved_at: string }

/** Liens fixes du pied de page (écrans de l'application), toujours disponibles. */
export const FOOTER_GROUPS: Array<{ key: FooterGroup; title: string; fixed: Array<{ label: string; to?: string; action?: 'cookies'; sort: number }> }> = [
  { key: 'sapsaphouse', title: 'SapSapHouse', fixed: [{ label: 'Contact', to: '/contact', sort: 4 }] },
  { key: 'voyageurs', title: 'Voyageurs', fixed: [
    { label: 'Rechercher un logement', to: '/resultats', sort: 1 },
    { label: 'Remboursement et annulation', to: '/remboursement-annulation', sort: 3 },
  ] },
  { key: 'proprietaires', title: 'Propriétaires', fixed: [{ label: 'Publier mon bien', to: '/publier', sort: 1 }] },
  { key: 'legal', title: 'Informations légales', fixed: [
    { label: 'Mentions légales', to: '/mentions-legales', sort: 5 },
    { label: 'Gérer mes cookies', action: 'cookies', sort: 6 },
  ] },
];

/** Liens d'une colonne : écrans fixes + pages publiées uniquement, dans l'ordre prévu. */
export function footerLinks(group: FooterGroup, pages: Array<Pick<SitePage, 'slug' | 'title' | 'status' | 'footer_group' | 'sort_order'>>) {
  const fixed = FOOTER_GROUPS.find(g => g.key === group)?.fixed ?? [];
  const published = pages
    .filter(p => p.footer_group === group && p.status === 'published')
    .map(p => ({ label: p.title, to: `/page/${p.slug}`, sort: p.sort_order }));
  return [...fixed, ...published].sort((a, b) => a.sort - b.sort);
}

export async function listPublishedPages(): Promise<SitePage[]> {
  const { data, error } = await db.from('site_pages').select('slug,title,status,footer_group,sort_order,updated_at').eq('status', 'published').order('sort_order');
  if (error) throw error;
  return data ?? [];
}
export async function fetchPublishedPage(slug: string): Promise<SitePage | null> {
  const { data, error } = await db.from('site_pages').select('*').eq('slug', slug).eq('status', 'published').maybeSingle();
  if (error) throw error;
  return data ?? null;
}
export async function listAllPages(): Promise<SitePage[]> {
  const { data, error } = await db.from('site_pages').select('*').order('footer_group').order('sort_order');
  if (error) throw error;
  return data ?? [];
}
export async function savePage(slug: string, patch: Pick<SitePage, 'title' | 'content' | 'status'>) {
  const { error } = await db.from('site_pages').update(patch).eq('slug', slug);
  if (error) throw error;
}
export async function listPageVersions(slug: string): Promise<SitePageVersion[]> {
  const { data, error } = await db.from('site_page_versions').select('*').eq('slug', slug).order('saved_at', { ascending: false }).limit(30);
  if (error) throw error;
  return data ?? [];
}

// ── Remboursement et annulation (barème validé par SapSapHouse) ──
export const CANCELLATION_TIERS = [
  { when: 'Plus de 48 h avant l’arrivée', refund: '100 %', note: 'Hors frais de service' },
  { when: 'Entre 48 h et 24 h avant l’arrivée', refund: '50 %', note: '' },
  { when: 'Moins de 24 h avant l’arrivée, ou non-présentation', refund: 'Aucun remboursement', note: '' },
];

/** Résumé du barème, affiché avant le paiement. */
export const CANCELLATION_SUMMARY = 'Annulation : 100 % remboursé à 48 h ou plus de l’arrivée, 50 % entre 48 h et 24 h, aucun remboursement ensuite.';

// ── Demandes de contact ──
export const CONTACT_SUBJECTS = ['Réservation', 'Paiement', 'Remboursement ou annulation', 'Publier un bien', 'Problème technique', 'Autre', 'Avis'] as const;
export interface ContactInput { name: string; phone: string; email: string; subject: string; propertyRef: string; message: string; website: string }

export function validateContact(c: ContactInput): Partial<Record<keyof ContactInput, string>> {
  const e: Partial<Record<keyof ContactInput, string>> = {};
  if (c.name.trim().length < 2) e.name = 'Indiquez votre nom.';
  if (c.phone.replace(/\D/g, '').length < 8) e.phone = 'Indiquez un numéro de téléphone valide.';
  if (c.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email.trim())) e.email = 'Adresse e-mail invalide.';
  if (!(CONTACT_SUBJECTS as readonly string[]).includes(c.subject)) e.subject = 'Choisissez un sujet.';
  if (c.message.trim().length < 10) e.message = 'Votre message doit contenir au moins 10 caractères.';
  return e;
}
/** Renvoie le numéro de demande. */
export async function submitContactRequest(c: ContactInput): Promise<string> {
  if (c.subject === 'Avis') {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) throw new Error('Connectez-vous pour laisser un avis.');
  }
  const { data, error } = await db.rpc('submit_contact_request', {
    _name: c.name, _phone: c.phone, _email: c.email || null, _subject: c.subject,
    _property_ref: c.propertyRef || null, _message: c.message, _website: c.website || null,
  });
  if (error) throw new Error(error.message);
  return data as string;
}
export type ContactStatus = 'new' | 'in_progress' | 'done';
export const CONTACT_STATUS_LABEL: Record<ContactStatus, string> = { new: 'Nouveau', in_progress: 'En cours', done: 'Traité' };
export interface ContactRequest {
  id: string; ticket_number: string; name: string; phone: string; email: string | null; subject: string;
  property_ref: string | null; message: string; status: ContactStatus; created_at: string;
}
export async function listContactRequests(): Promise<ContactRequest[]> {
  const { data, error } = await db.from('contact_requests').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  return data ?? [];
}
export async function setContactStatus(id: string, status: ContactStatus) {
  const { error } = await db.from('contact_requests').update({ status }).eq('id', id);
  if (error) throw error;
}
