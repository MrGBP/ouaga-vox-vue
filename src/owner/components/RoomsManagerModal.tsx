import { useCallback, useEffect, useState } from 'react';
import { BedDouble, Copy, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import RefBadge from '@/components/RefBadge';
import MediaUploader from '@/admin/components/MediaUploader';
import {
  RENTAL_MODES, BED_TYPES, COOLING, EMPTY_ROOM, fetchHome, fetchRooms, saveRoom, duplicateRoom, deleteRoom,
  setRentalMode, setHomePrice, suggestedEntirePrice, roomSummary, validateRoom,
  type HomeForRooms, type RentalMode, type Room, type RoomDraft,
} from '@/lib/rooms';

interface Props { open: boolean; homeId: string; onClose: (changed: boolean) => void }

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);
const field = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm';

/** Mode de location d'un bien et gestion de ses chambres. */
export default function RoomsManagerModal({ open, homeId, onClose }: Props) {
  const [home, setHome] = useState<HomeForRooms | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const [editing, setEditing] = useState<{ id?: string; draft: RoomDraft } | null>(null);
  const [homePrice, setHomePriceInput] = useState('');

  const load = useCallback(async () => {
    try {
      const [h, r] = await Promise.all([fetchHome(homeId), fetchRooms(homeId)]);
      setHome(h); setRooms(r); setHomePriceInput(String(h.price || ''));
    } catch (e: any) { toast.error(e?.message ?? 'Erreur'); }
    finally { setLoading(false); }
  }, [homeId]);

  useEffect(() => { if (open) { setLoading(true); setEditing(null); setChanged(false); void load(); } }, [open, load]);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try { await fn(); setChanged(true); toast.success(ok); await load(); }
    catch (e: any) { toast.error(e?.message ?? 'Erreur'); }
    finally { setBusy(false); }
  };

  const changeMode = (mode: RentalMode) => {
    if (!home || mode === home.rental_mode) return;
    void run(() => setRentalMode(home.id, mode), 'Mode de location enregistré');
  };

  const submitRoom = () => {
    if (!home || !editing) return;
    const err = validateRoom(editing.draft);
    if (err) { toast.error(err); return; }
    void run(async () => {
      const saved = await saveRoom(home, editing.draft, editing.id);
      setEditing({ id: saved.id, draft: saved });
    }, editing.id ? 'Chambre mise à jour' : 'Chambre ajoutée — ajoutez maintenant ses photos');
  };

  const sum = suggestedEntirePrice(rooms);
  const byRoom = home && home.rental_mode !== 'entire';

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(changed); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Location et chambres</DialogTitle>
          <DialogDescription>
            {home ? <>{home.title} <RefBadge refCode={home.ref_code} /></> : 'Chargement…'}
          </DialogDescription>
        </DialogHeader>

        {loading || !home ? (
          <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : (
          <div className="space-y-5">
            <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              Toute modification est vérifiée par SapSapHouse avant d'être visible : le logement et ses chambres sont validés ensemble.
            </p>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-foreground mb-1">Comment louez-vous ce bien ?</legend>
              <div role="radiogroup" aria-label="Mode de location" className="grid gap-2">
                {RENTAL_MODES.map(m => (
                  <button key={m.value} type="button" role="radio" aria-checked={home.rental_mode === m.value} disabled={busy}
                    onClick={() => changeMode(m.value)}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${home.rental_mode === m.value ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'}`}>
                    <span className="block text-sm font-semibold text-foreground">{m.label}</span>
                    <span className="block text-xs text-muted-foreground">{m.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            {byRoom && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">Chambres ({rooms.length})</h3>
                  {!editing && (
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditing({ draft: { ...EMPTY_ROOM, name: `Chambre ${rooms.length + 1}` } })}>
                      <Plus className="h-4 w-4" /> Ajouter une chambre
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">Les espaces communs (cuisine, salon, cour…) sont décrits une seule fois, sur le logement.</p>

                {rooms.length === 0 && !editing && (
                  <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Aucune chambre pour le moment.</p>
                )}

                <ul className="space-y-2">
                  {rooms.map(r => (
                    <li key={r.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-start gap-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted flex items-center justify-center">
                          {r.images[0] ? <img src={r.images[0]} alt="" className="h-full w-full object-cover" /> : <BedDouble className="h-5 w-5 text-muted-foreground" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-foreground break-words">{r.name} <RefBadge refCode={r.ref_code} /></p>
                          <p className="text-xs text-muted-foreground">{roomSummary(r)}</p>
                          <p className="text-sm font-bold text-primary">{fmt(r.price)} FCFA / nuit</p>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" className="gap-1.5 text-xs" disabled={busy} onClick={() => setEditing({ id: r.id, draft: r })}><Pencil className="h-3 w-3" /> Modifier</Button>
                        <Button size="sm" variant="outline" className="gap-1.5 text-xs" disabled={busy} onClick={() => run(async () => { await duplicateRoom(home, r); }, 'Chambre dupliquée')}><Copy className="h-3 w-3" /> Dupliquer cette chambre</Button>
                        <Button size="sm" variant="ghost" className="gap-1.5 text-xs text-destructive hover:text-destructive" disabled={busy}
                          onClick={() => { if (confirm(`Supprimer « ${r.name} » ?`)) void run(async () => { await deleteRoom(r.id); if (editing?.id === r.id) setEditing(null); }, 'Chambre supprimée'); }}>
                          <Trash2 className="h-3 w-3" /> Supprimer
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>

                {editing && (
                  <div className="space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
                    <h4 className="text-sm font-semibold text-foreground">{editing.id ? 'Modifier la chambre' : 'Nouvelle chambre'}</h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-medium text-foreground">Nom de la chambre
                        <Input className="mt-1" maxLength={40} value={editing.draft.name} onChange={e => setEditing({ ...editing, draft: { ...editing.draft, name: e.target.value } })} />
                      </label>
                      <label className="text-xs font-medium text-foreground">Prix par nuitée (FCFA)
                        <Input className="mt-1" type="number" min={0} step={500} value={editing.draft.price || ''} onChange={e => setEditing({ ...editing, draft: { ...editing.draft, price: Number(e.target.value) } })} />
                      </label>
                      <label className="text-xs font-medium text-foreground">Type de lit
                        <select className={`${field} mt-1`} value={editing.draft.bed} onChange={e => setEditing({ ...editing, draft: { ...editing.draft, bed: e.target.value } })}>
                          {BED_TYPES.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
                        </select>
                      </label>
                      <label className="text-xs font-medium text-foreground">Salle de bain
                        <select className={`${field} mt-1`} value={editing.draft.bathroom} onChange={e => setEditing({ ...editing, draft: { ...editing.draft, bathroom: e.target.value as any } })}>
                          <option value="privative">Privée</option>
                          <option value="partagee">Partagée</option>
                        </select>
                      </label>
                      <label className="text-xs font-medium text-foreground sm:col-span-2">Climatisation ou ventilateur
                        <select className={`${field} mt-1`} value={editing.draft.cooling} onChange={e => setEditing({ ...editing, draft: { ...editing.draft, cooling: e.target.value as any } })}>
                          {COOLING.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </select>
                      </label>
                    </div>
                    {editing.id ? (
                      <div>
                        <p className="mb-1 text-xs font-medium text-foreground">Photos de la chambre</p>
                        <MediaUploader propertyId={editing.id} />
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">Enregistrez la chambre pour ajouter ses photos.</p>
                    )}
                    <div className="flex gap-2">
                      <Button size="sm" onClick={submitRoom} disabled={busy}>{busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Enregistrer la chambre</Button>
                      <Button size="sm" variant="outline" onClick={() => { setEditing(null); void load(); }}>Fermer</Button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {home.rental_mode === 'both' && (
              <section className="space-y-2 rounded-lg border border-border p-3">
                <h3 className="text-sm font-semibold text-foreground">Prix du logement entier</h3>
                {rooms.length > 0 && <p className="text-xs text-muted-foreground">Somme des chambres : <strong>{fmt(sum)} FCFA / nuit</strong>. Vous pouvez garder ce montant ou le modifier.</p>}
                <div className="flex flex-wrap items-end gap-2">
                  <label className="text-xs font-medium text-foreground">Prix par nuitée (FCFA)
                    <Input className="mt-1 w-44" type="number" min={0} step={500} aria-label="Prix du logement entier" value={homePrice} onChange={e => setHomePriceInput(e.target.value)} />
                  </label>
                  {rooms.length > 0 && <Button size="sm" variant="outline" onClick={() => setHomePriceInput(String(sum))}>Utiliser la somme</Button>}
                  <Button size="sm" disabled={busy || Number(homePrice) === home.price} onClick={() => run(() => setHomePrice(home.id, Number(homePrice)), 'Prix du logement enregistré')}>Enregistrer le prix</Button>
                </div>
              </section>
            )}

            <div className="flex justify-end">
              <Button variant="outline" onClick={() => onClose(changed)}>Terminer</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
