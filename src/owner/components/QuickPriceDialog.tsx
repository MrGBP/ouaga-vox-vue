import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { setHomePrice } from '@/lib/rooms';

interface Props { open: boolean; propertyId: string; title: string; currentPrice: number; published: boolean; onClose: (changed: boolean) => void }

/** Action rapide « Modifier le prix » : le nouveau prix repasse par la validation. */
export default function QuickPriceDialog({ open, propertyId, title, currentPrice, published, onClose }: Props) {
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setPrice(String(currentPrice || '')); }, [open, currentPrice]);

  const save = async () => {
    setBusy(true);
    try { await setHomePrice(propertyId, Number(price)); toast.success('Prix enregistré — en attente de validation'); onClose(true); }
    catch (e: any) { toast.error(e?.message ?? 'Erreur'); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(false); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Modifier le prix</DialogTitle>
          <DialogDescription>{title}</DialogDescription>
        </DialogHeader>
        <label className="text-xs font-medium text-foreground">Prix par nuitée (FCFA)
          <Input className="mt-1" type="number" min={0} step={500} value={price} onChange={e => setPrice(e.target.value)} />
        </label>
        {published && <p className="text-xs text-muted-foreground">Ce bien est en ligne : il sera masqué le temps que SapSapHouse vérifie le nouveau prix.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)}>Annuler</Button>
          <Button onClick={save} disabled={busy || !Number(price) || Number(price) === currentPrice}>Enregistrer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
