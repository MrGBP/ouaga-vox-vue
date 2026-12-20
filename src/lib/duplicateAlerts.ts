import { supabase } from '@/integrations/supabase/client';

/** Why two listings look like the same property (computed by the database). */
export const DUPLICATE_REASON_LABEL: Record<string, string> = {
  location: 'Même emplacement',
  address: 'Même adresse',
  title: 'Même titre',
  contact: 'Même contact et mêmes caractéristiques',
};

export type DuplicateListing = {
  id: string; ref_code?: string; features?: any; title: string; type: string; quartier: string; address: string; price: number;
  images: string[] | null; admin_status: string; created_at: string; owner_id: string | null;
};
export type DuplicateContact = { owner_name: string | null; whatsapp: string | null; phone: string | null };
export type DuplicateAlert = {
  id: string; reasons: string[]; created_at: string;
  property: DuplicateListing | null; original: DuplicateListing | null;
  contacts: Record<string, DuplicateContact>;
};

const LISTING = 'id,ref_code,features,title,type,quartier,address,price,images,admin_status,created_at,owner_id';

/** Open duplicate alerts with both listings and their private owner contacts (staff only). */
export async function fetchOpenDuplicateAlerts(): Promise<DuplicateAlert[]> {
  const { data, error } = await supabase.from('property_duplicate_alerts')
    .select(`id,reasons,created_at,property:properties!property_duplicate_alerts_property_id_fkey(${LISTING}),original:properties!property_duplicate_alerts_duplicate_of_fkey(${LISTING})`)
    .eq('status', 'open')
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as unknown as Omit<DuplicateAlert, 'contacts'>[];
  const ids = [...new Set(rows.flatMap(r => [r.property?.id, r.original?.id]).filter(Boolean) as string[])];
  let contacts: Record<string, DuplicateContact> = {};
  if (ids.length) {
    const { data: cs } = await supabase.from('property_owner_contacts')
      .select('property_id,owner_name,whatsapp,phone').in('property_id', ids);
    contacts = Object.fromEntries((cs ?? []).map(c => [c.property_id, c]));
  }
  return rows.map(r => ({ ...r, contacts }));
}

/** Decisions go only through staff_resolve_duplicate, which enforces who may cancel what. */
export async function resolveDuplicateAlert(alertId: string, decision: 'distinct' | 'duplicate', removeId?: string, note?: string) {
  const { error } = await supabase.rpc('staff_resolve_duplicate', {
    _alert: alertId, _decision: decision, _remove: removeId ?? null, _note: note?.trim() || null,
  });
  if (error) throw error;
}
