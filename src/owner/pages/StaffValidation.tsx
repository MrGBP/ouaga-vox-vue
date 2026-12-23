import { useListingReviewRefresh } from '@/hooks/useListingReviewRefresh';
import { nightlyPrice } from '@/lib/pricing';
import { useEffect, useState } from 'react';
import { Check, ChevronDown, Loader2, Phone, RefreshCcw, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import PropertyImage from '@/components/PropertyImage';
import { ADMIN_STATUS_LABEL } from '../lib/ownerService';
import { REVIEWABLE_STATUSES } from '@/lib/agentAccess';
import DuplicateAlerts from '@/components/staff/DuplicateAlerts';
import RefBadge from '@/components/RefBadge';
import ListingSearchInput, { useListingSearch } from '@/components/staff/ListingSearchInput';
import { matchesListingSearch } from '@/lib/listingSearch';

type Row = {
  id: string;
  ref_code?: string | null;
  price_unit?: string;
  features?: any; title: string; description: string | null; type: string; quartier: string; address: string;
  price: number; bedrooms: number | null; bathrooms: number | null; images: string[] | null;
  updated_at: string; admin_status: keyof typeof ADMIN_STATUS_LABEL; created_at: string; owner_updated_at: string | null;
  last_correction_note: string | null;
};
type Contact = { owner_name: string | null; whatsapp: string | null; phone: string | null };
type Decision = 'published' | 'rejected';

/** Validation queue for collaborators: decisions go through staff_review_property only. */
export default function StaffValidation() {
  const [items, setItems] = useState<Row[]>([]);
  const [contacts, setContacts] = useState<Record<string, Contact>>({});
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useListingSearch();

  const reload = async () => {
    setLoading(true);
    const { data, error } = await supabase.from('properties')
      .select('id,ref_code,features,title,description,type,quartier,address,price,bedrooms,bathrooms,images,admin_status,updated_at,created_at,owner_updated_at,last_correction_note')
      .in('admin_status', [...REVIEWABLE_STATUSES])
      .is('parent_id' as any, null)
      .order('created_at', { ascending: true });
    if (error) toast.error(error.message);
    const rows = (data ?? []) as Row[];
    setItems(rows);
    if (rows.length) {
      const { data: cs } = await supabase.from('property_owner_contacts')
        .select('property_id,owner_name,whatsapp,phone').in('property_id', rows.map(r => r.id));
      setContacts(Object.fromEntries((cs ?? []).map(c => [c.property_id, c])));
    }
    setLoading(false);
  };
  useListingReviewRefresh(reload);
  useEffect(() => { void reload(); }, []);

  const decide = async (row: Row, decision: Decision) => {
    if (decision !== 'published' && !note.trim()) { toast.error('Indiquez le motif avant de continuer.'); return; }
    setBusy(true);
    const { error } = await supabase.rpc('review_listing_version', { _id: row.id, _decision: decision, _note: note.trim() || null, _expected_updated_at: row.updated_at });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(decision === 'published' ? 'Bien publié' : decision === 'rejected' ? 'Bien refusé' : 'Corrections demandées');
    setNote(''); setOpenId(null);
    void reload();
  };

  const shown = items.filter(i => matchesListingSearch(i, search));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Validation des biens</h2>
          <p className="text-sm text-muted-foreground">Vérifiez les annonces en attente, puis publiez, demandez des corrections ou refusez.</p>
        </div>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void reload()}>
          <RefreshCcw className="h-4 w-4" /> Actualiser
        </Button>
      </div>

      <DuplicateAlerts onChanged={() => void reload()} />

      <ListingSearchInput value={search} onChange={setSearch} />

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
      ) : shown.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">{search.trim() ? 'Aucune annonce en attente ne correspond à cette recherche.' : 'Aucune annonce en attente de validation.'}</Card>
      ) : (
        <div className="grid gap-3">
          {shown.map(row => {
            const open = openId === row.id;
            const c = contacts[row.id];
            return (
              <Card key={row.id} className="overflow-hidden">
                <button type="button" aria-expanded={open}
                  onClick={() => { setOpenId(open ? null : row.id); setNote(''); }}
                  className="w-full flex items-center gap-3 p-3 text-left hover:bg-muted/40">
                  <div className="w-20 h-16 rounded-lg overflow-hidden bg-muted shrink-0">
                    <PropertyImage src={row.images?.[0]} alt={row.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-sm truncate">{row.title}</h3>
                      <RefBadge refCode={row.ref_code} />
                      <Badge variant="outline" className={ADMIN_STATUS_LABEL[row.admin_status].color}>{ADMIN_STATUS_LABEL[row.admin_status].label}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{row.type} · {row.quartier}</p>
                    <p className="text-sm font-bold text-primary">{nightlyPrice(row).toLocaleString('fr-FR')} FCFA</p>
                  </div>
                  <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>

                {open && (
                  <div className="border-t p-3 space-y-3">
                    {(row.images?.length ?? 0) > 0 && (
                      <div className="flex gap-2 overflow-x-auto">
                        {row.images!.map((src, i) => (
                          <a key={i} href={src} target="_blank" rel="noreferrer" className="w-32 h-24 rounded-lg overflow-hidden bg-muted shrink-0">
                            <PropertyImage src={src} alt={`${row.title} ${i + 1}`} className="w-full h-full object-cover" />
                          </a>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {row.address} · {row.bedrooms ?? '—'} ch. · {row.bathrooms ?? '—'} sdb · soumis le {new Date(row.owner_updated_at ?? row.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                    </p>
                    <p className="text-sm whitespace-pre-wrap">{row.description || 'Aucune description.'}</p>
                    {row.admin_status === 'corrections' && row.last_correction_note && (
                      <p className="text-xs rounded-lg border border-orange-300 bg-orange-50 text-orange-900 p-2 whitespace-pre-wrap">Corrections déjà demandées : {row.last_correction_note}</p>
                    )}
                    <div className="rounded-lg bg-muted/60 p-2 text-xs flex items-start gap-2">
                      <Phone className="h-3.5 w-3.5 mt-0.5 text-muted-foreground" />
                      <div>
                        <p className="font-semibold">Contact du propriétaire (privé, jamais affiché au public)</p>
                        <p className="text-muted-foreground">
                          {c ? [c.owner_name, c.whatsapp && `WhatsApp ${c.whatsapp}`, c.phone && `Tél. ${c.phone}`].filter(Boolean).join(' · ') || 'Non renseigné' : 'Non renseigné'}
                        </p>
                      </div>
                    </div>
                    <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={1000}
                      aria-label="Motif" placeholder="Motif (obligatoire pour des corrections ou un refus)" className="form-input w-full text-sm" />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={busy} className="gap-1.5 bg-green-600 hover:bg-green-700 text-white" onClick={() => decide(row, 'published')}>
                        <Check className="h-4 w-4" /> Valider et publier
                      </Button>
                      <Button size="sm" variant="ghost" disabled={busy} className="gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => decide(row, 'rejected')}>
                        <X className="h-4 w-4" /> Refuser
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
