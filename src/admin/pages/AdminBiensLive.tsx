import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useListingReviewRefresh } from '@/hooks/useListingReviewRefresh';
import { ADMIN_STATUS_LABEL } from '@/owner/lib/ownerService';
import { nightlyPrice } from '@/lib/pricing';
import { useEffect, useState } from 'react';
import { Plus, Trash2, Edit, Check, Database, Eye } from 'lucide-react';
import { toast } from 'sonner';
import {
  fetchAllPropertiesAdmin, adminDeleteProperty, adminSetStatus,
} from '@/lib/propertiesService';
import type { Property } from '@/lib/mockData';
import PropertyReviewPanel from '@/admin/components/PropertyReviewPanel';
import OwnerPropertyFormModal from '@/owner/components/OwnerPropertyFormModal';
import type { OwnerPropertyRow } from '@/owner/lib/ownerService';
import { useAuth } from '@/hooks/useAuth';
import RefBadge from '@/components/RefBadge';
import ListingSearchInput, { useListingSearch } from '@/components/staff/ListingSearchInput';
import { matchesListingSearch } from '@/lib/listingSearch';

export default function AdminBiensLive() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: allItems = [], isLoading: loading, error } = useQuery({ queryKey: ['admin-production-properties'], queryFn: fetchAllPropertiesAdmin });
  const [search, setSearch] = useListingSearch();
  const items = allItems.filter(p => matchesListingSearch(p, search));
  const [editing, setEditing] = useState<OwnerPropertyRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const reload = () => queryClient.invalidateQueries({ queryKey: ['admin-production-properties'] });
  const live = useListingReviewRefresh(reload);

  const startEdit = (p: Property) => {
    // OwnerPropertyFormModal recharge la fiche complète via supabase à l'ouverture.
    setEditing({
      id: p.id,
      ref_code: p.ref_code,
      title: p.title,
      type: p.type,
      quartier: p.quartier,
      address: p.address,
      price: p.price,
      images: p.images ?? [],
      admin_status: ((p as any).admin_status ?? 'pending') as any,
      status: (p as any).status ?? null,
      view_count: (p as any).view_count ?? 0,
      favorite_count: (p as any).favorite_count ?? 0,
      created_at: (p as any).created_at ?? new Date().toISOString(),
      published_at: (p as any).published_at ?? null,
      reviewed_at: (p as any).reviewed_at ?? null,
      owner_updated_at: (p as any).owner_updated_at ?? null,
      last_correction_note: (p as any).last_correction_note ?? null,
      last_correction_at: (p as any).last_correction_at ?? null,
      correction_round: (p as any).correction_round ?? 0,
    });
  };

  const remove = async (p: Property) => {
    if (!confirm(`Supprimer "${p.title}" ?`)) return;
    try { await adminDeleteProperty(p.id); toast.success('Supprimé'); await reload(); }
    catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><Database size={20} /> Biens (production)</h1>
          <p className="text-xs text-muted-foreground">
            Toute création ou modification doit être examinée avant publication.
            {live && <span className="block">Mise à jour en direct</span>}
          </p>
        </div>
        <button
          onClick={() => {
            if (!user?.id) { toast.error('Connecte-toi en tant qu\'admin pour publier un bien.'); return; }
            setCreating(true);
          }}
          className="px-3 h-9 rounded-lg bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1.5"
        >
          <Plus size={14} /> Nouveau bien
        </button>
      </div>

      <ListingSearchInput value={search} onChange={setSearch} />

      {error ? <div role="alert">Impossible de charger les biens. <button onClick={() => void reload()}>Réessayer</button></div> : loading ? <p className="text-xs text-muted-foreground">Chargement…</p> : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-muted">
              <tr>
                <th className="text-left p-2.5">Titre</th>
                <th className="text-left p-2.5">Pays</th>
                <th className="text-left p-2.5">Quartier</th>
                <th className="text-right p-2.5">Prix</th>
                <th className="text-left p-2.5 min-w-[260px]">Statut</th>
                <th className="text-right p-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">{search ? 'Aucun bien ne correspond à cette recherche.' : 'Aucun bien en base. Crée le premier !'}</td></tr>
              )}
              {items.map(p => {
                const current = (p as any).admin_status ?? 'pending';
                const cc = ((p as any).country_code || (p as any).country || '—').toString().toUpperCase();
                return (
                  <tr key={p.id} className="border-t border-border hover:bg-muted/40">
                    <td className="p-2.5 font-medium">{p.title}<div><RefBadge refCode={p.ref_code} className="text-[11px] text-primary" /></div></td>
                    <td className="p-2.5 text-muted-foreground">{cc}</td>
                    <td className="p-2.5 text-muted-foreground">{p.quartier}</td>
                    <td className="p-2.5 text-right">{nightlyPrice(p).toLocaleString('fr-FR')} / nuit</td>
                    <td className="p-2.5">
                      <span>{ADMIN_STATUS_LABEL[current]?.label ?? current}</span>
                    </td>
                    <td className="p-2.5 text-right">
                      <div className="inline-flex gap-1">
                        <button onClick={() => setReviewId(p.id)} title="Examiner"
                          className="px-2 h-7 rounded text-[11px] font-semibold border border-primary text-primary bg-primary/5 hover:bg-primary/10 flex items-center gap-1">
                          <Eye size={12} /> Examiner
                        </button>
                        <button onClick={() => startEdit(p)} title="Modifier" className="p-1.5 rounded hover:bg-muted"><Edit size={13} /></button>
                        <button onClick={() => remove(p)} title="Supprimer" className="p-1.5 rounded hover:bg-red-50 text-red-600"><Trash2 size={13} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Formulaire complet (mêmes capacités que le propriétaire + admin mode) */}
      {creating && user?.id && (
        <OwnerPropertyFormModal
          open={true}
          ownerId={user.id}
          adminMode
          onClose={(didChange) => { setCreating(false); if (didChange) reload(); }}
        />
      )}
      {editing && user?.id && (
        <OwnerPropertyFormModal
          open={true}
          ownerId={user.id}
          initial={editing}
          adminMode
          onClose={(didChange) => { setEditing(null); if (didChange) reload(); }}
        />
      )}

      {reviewId && (
        <PropertyReviewPanel propertyId={reviewId} onClose={() => setReviewId(null)} onChanged={reload} />
      )}
    </div>
  );
}
