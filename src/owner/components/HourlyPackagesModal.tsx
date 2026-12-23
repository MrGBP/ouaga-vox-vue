import { useCallback, useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { addPackage, deletePackage, listOwnerPackages, setPackageActive, type HourlyPackage } from '@/lib/hostService';

interface Props { open: boolean; propertyId: string; propertyTitle: string; onClose: (changed: boolean) => void }
const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

/** Forfaits à l'heure d'un bien (option activée par SapSapHouse pour le propriétaire). */
export default function HourlyPackagesModal({ open, propertyId, propertyTitle, onClose }: Props) {
  const [items, setItems] = useState<HourlyPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [hours, setHours] = useState('4');
  const [price, setPrice] = useState('');
  const [changed, setChanged] = useState(false);

  const load = useCallback(async () => {
    try { setItems(await listOwnerPackages(propertyId)); }
    catch (e: any) { toast.error(e?.message ?? 'Erreur'); }
    finally { setLoading(false); }
  }, [propertyId]);
  useEffect(() => { if (open) { setLoading(true); setChanged(false); void load(); } }, [open, load]);

  const run = async (fn: () => Promise<void>, ok: string) => {
    try { await fn(); setChanged(true); toast.success(ok); await load(); }
    catch (e: any) { toast.error(e?.message ?? 'Erreur'); }
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(changed); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Forfaits à l'heure</DialogTitle>
          <DialogDescription>{propertyTitle}</DialogDescription>
        </DialogHeader>
        <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          Un forfait réservé bloque toute la journée. Les forfaits s'affichent seulement sur la fiche du bien, après vérification par SapSapHouse.
        </p>
        {loading ? <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div> : (
          <ul className="space-y-2">
            {items.length === 0 && <li className="text-sm text-muted-foreground">Aucun forfait pour ce bien.</li>}
            {items.map(k => (
              <li key={k.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                <span className="text-sm font-semibold text-foreground">{k.hours} h — {fmt(k.price)} FCFA</span>
                <span className="flex items-center gap-2">
                  <Switch aria-label={`Proposer le forfait ${k.hours} h`} checked={!!k.active} onCheckedChange={v => run(() => setPackageActive(k.id, v), v ? 'Forfait proposé' : 'Forfait retiré')} />
                  <Button size="icon" variant="ghost" aria-label={`Supprimer le forfait ${k.hours} h`} className="text-destructive hover:text-destructive" onClick={() => run(() => deletePackage(k.id), 'Forfait supprimé')}><Trash2 className="h-4 w-4" /></Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-2 border-t border-border pt-3">
          <label className="text-xs font-medium text-foreground">Durée (heures)
            <Input className="mt-1 w-24" type="number" min={1} max={23} value={hours} onChange={e => setHours(e.target.value)} />
          </label>
          <label className="text-xs font-medium text-foreground">Prix (FCFA)
            <Input className="mt-1 w-32" type="number" min={0} step={500} value={price} onChange={e => setPrice(e.target.value)} />
          </label>
          <Button onClick={() => run(async () => { await addPackage(propertyId, Number(hours), Number(price)); setPrice(''); }, 'Forfait ajouté')}>Ajouter le forfait</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
