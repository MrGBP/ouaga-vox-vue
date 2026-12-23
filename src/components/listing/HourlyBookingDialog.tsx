import { useEffect, useState } from 'react';
import { CANCELLATION_SUMMARY } from '@/lib/siteContent';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import OccupantFields from '@/components/payment/OccupantFields';
import SimulatedPaymentPanel from '@/components/payment/SimulatedPaymentPanel';
import { ID_REMINDER, setReservationOccupant, todayKey, validateOccupant, type Occupant } from '@/lib/occupant';
import { createHourlyHold, type HourlyPackage } from '@/lib/hostService';

interface Props { propertyTitle: string; packages: HourlyPackage[]; initialId: string; onClose: () => void }

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);
const input = 'mt-1 w-full px-3 py-2.5 rounded-lg border border-border text-sm bg-background';

/** Réservation d'un forfait à l'heure : la journée est bloquée et l'identité de la personne qui séjourne reste demandée. */
export default function HourlyBookingDialog({ propertyTitle, packages, initialId, onClose }: Props) {
  const { user } = useAuth();
  const [packageId, setPackageId] = useState(initialId);
  const [day, setDay] = useState('');
  const [arrival, setArrival] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [forOther, setForOther] = useState(false);
  const [occupant, setOccupant] = useState<Occupant>({ name: '', phone: '', relation: '' });
  const [busy, setBusy] = useState(false);
  const [stay, setStay] = useState<any>(null);
  const pkg = packages.find(p => p.id === packageId) ?? packages[0];

  useEffect(() => {
    if (!user) return;
    supabase.from('profiles').select('full_name, phone').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (data?.full_name) setName(data.full_name);
      if (data?.phone) setPhone(data.phone);
    });
  }, [user]);

  const submit = async () => {
    if (!day || !arrival) return toast.error('Choisissez le jour et l’heure d’arrivée.');
    if (name.trim().length < 2 || phone.replace(/\D/g, '').length < 8) return toast.error('Indiquez votre nom et votre téléphone.');
    const err = forOther ? validateOccupant(occupant) : null;
    if (err) return toast.error(err);
    setBusy(true);
    try {
      const row = await createHourlyHold({ packageId: pkg.id, day, arrival, name: name.trim(), phone: phone.trim() });
      if (forOther) {
        try { await setReservationOccupant(row.id, occupant); }
        catch { toast.error('Personne qui séjourne non enregistrée : vous pourrez l’indiquer dans « Mes séjours ».'); }
      }
      setStay(row);
    } catch (e: any) { toast.error(e?.message ?? 'Réservation impossible'); }
    finally { setBusy(false); }
  };

  return createPortal(
    <div className="fixed inset-0 z-[800] flex items-center justify-center bg-foreground/40 p-4">
      <div role="dialog" aria-modal="true" aria-label="Réserver un forfait à l'heure" className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h3 className="text-base font-bold text-foreground">{stay ? 'Paiement Mobile Money' : 'Forfait à l’heure'}</h3>
          <button type="button" aria-label="Fermer" onClick={onClose} className="rounded-full p-1.5 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        {stay ? (
          <div className="p-5 space-y-3">
            <div className="rounded-xl bg-muted/50 p-3 text-xs space-y-1.5">
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Bien</span><span className="font-semibold text-right break-words">{propertyTitle}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Forfait</span><span className="font-semibold">{pkg.hours} h · arrivée {arrival}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Jour</span><span className="font-semibold">{new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { dateStyle: 'long' })}</span></div>
            </div>
            <SimulatedPaymentPanel
              stay={{ id: stay.id, confirmation_number: stay.confirmation_number, total_price: Number(stay.total_price), hold_expires_at: stay.hold_expires_at ?? null, property_title: propertyTitle }}
              defaultPhone={phone}
              onRestartBooking={() => setStay(null)}
            />
            <Link to="/mon-compte?tab=sejours" onClick={onClose} className="block text-center text-xs font-semibold text-primary hover:underline">Suivre mes séjours et reçus</Link>
          </div>
        ) : (
          <div className="p-5 space-y-3">
            <p className="text-sm text-muted-foreground break-words">{propertyTitle}</p>
            <label className="block text-xs font-medium text-foreground">Forfait
              <select className={input} value={pkg.id} onChange={e => setPackageId(e.target.value)}>
                {packages.map(p => <option key={p.id} value={p.id}>{p.hours} h — {fmt(p.price)} FCFA</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-medium text-foreground">Jour
                <input type="date" min={todayKey()} className={input} value={day} onChange={e => setDay(e.target.value)} />
              </label>
              <label className="block text-xs font-medium text-foreground">Heure d'arrivée
                <input type="time" className={input} value={arrival} onChange={e => setArrival(e.target.value)} />
              </label>
            </div>
            <label className="block text-xs font-medium text-foreground">Votre nom
              <input type="text" className={input} value={name} maxLength={100} onChange={e => setName(e.target.value)} />
            </label>
            <label className="block text-xs font-medium text-foreground">Votre téléphone
              <input type="tel" className={input} value={phone} maxLength={30} onChange={e => setPhone(e.target.value)} />
            </label>
            <OccupantFields forOther={forOther} occupant={occupant} onForOther={setForOther} onChange={setOccupant} />
            <p className="text-[11px] text-muted-foreground">{ID_REMINDER} Le forfait bloque le logement pour toute la journée choisie.</p>
            <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Total</span><span className="font-bold text-foreground">{fmt(pkg.price)} FCFA</span>
            </div>
            <Button onClick={submit} disabled={busy} className="w-full h-11">{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Continuer vers le paiement</Button>
            <p className="text-center text-[11px] text-muted-foreground">{CANCELLATION_SUMMARY} <Link to="/remboursement-annulation" className="underline">Remboursement et annulation</Link></p>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
