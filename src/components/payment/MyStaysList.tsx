import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, FileText, Loader2, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { canPayStay, refundExplanation, type RefundTerms } from '@/lib/paymentLogic';
import { cancelMyStay, getCancellationQuote, listMyStays, runBookingMaintenance, subscribeStays, RECEIPT_KIND_LABEL, type StayBundle } from '@/lib/paymentsService';
import SimulatedPaymentPanel from './SimulatedPaymentPanel';
import { StayStatusBadge, PaymentStatusBadge, RefundNote, fmtStayDate } from './StayBadges';
import OccupantFields from './OccupantFields';
import { canChangeOccupant, setReservationOccupant, todayKey, validateOccupant, type Occupant } from '@/lib/occupant';

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

export default function MyStaysList({ userId, defaultPhone }: { userId: string; defaultPhone?: string }) {
  const [stays, setStays] = useState<StayBundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<StayBundle | null>(null);
  const [editing, setEditing] = useState<StayBundle | null>(null);
  const [forOther, setForOther] = useState(false);
  const [occupant, setOccupant] = useState<Occupant>({ name: '', phone: '', relation: '' });
  const [savingOccupant, setSavingOccupant] = useState(false);

  const openOccupant = (s: StayBundle) => {
    setForOther(!!s.occupant_name);
    setOccupant({ name: s.occupant_name ?? '', phone: s.occupant_phone ?? '', relation: s.occupant_relation ?? '' });
    setEditing(s);
  };
  const saveOccupant = async () => {
    if (!editing) return;
    const err = forOther ? validateOccupant(occupant) : null;
    if (err) { toast.error(err); return; }
    setSavingOccupant(true);
    try {
      await setReservationOccupant(editing.id, forOther ? occupant : null);
      toast.success('Personne qui séjourne enregistrée');
      setEditing(null); load();
    } catch (e: any) { toast.error(e.message); }
    finally { setSavingOccupant(false); }
  };

  const load = useCallback(async () => {
    try { setStays(await listMyStays(userId)); }
    catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  }, [userId]);

  useEffect(() => {
    runBookingMaintenance().finally(load);
    const off = subscribeStays(`me-${userId}`, load);
    return off;
  }, [load, userId]);

  const [cancelling, setCancelling] = useState<StayBundle | null>(null);
  const [terms, setTerms] = useState<RefundTerms | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  const openCancel = async (s: StayBundle) => {
    setTerms(null); setCancelling(s);
    try { setTerms(await getCancellationQuote(s.id)); }
    catch (e: any) { toast.error(e.message); setCancelling(null); }
  };
  const confirmCancel = async () => {
    if (!cancelling) return;
    setCancelBusy(true);
    try { await cancelMyStay(cancelling.id); toast.success('Réservation annulée'); setCancelling(null); load(); }
    catch (e: any) { toast.error(e.message); }
    finally { setCancelBusy(false); }
  };

  if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;
  if (stays.length === 0) return (
    <Card className="p-8 text-center text-sm text-muted-foreground">
      Aucun séjour réservé. <Link to="/resultats" className="text-primary underline">Trouver un logement</Link>
    </Card>
  );

  return (
    <div className="space-y-3">
      {stays.map(s => {
        const payable = canPayStay(s.status, s.hold_expires_at);
        const cancellable = ['awaiting_payment', 'paid_awaiting_owner', 'pending'].includes(s.status)
          || (s.status === 'confirmed' && new Date(s.check_in + 'T00:00:00') > new Date());
        return (
          <Card key={s.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-mono text-muted-foreground">{s.confirmation_number}</p>
                <Link to={`/property/${s.property_id}`} className="font-semibold text-foreground hover:underline line-clamp-1">{s.property_title}</Link>
                <p className="text-xs text-muted-foreground">{s.property_quartier} · {fmtStayDate(s.check_in)} → {fmtStayDate(s.check_out)} · {s.nights} nuit(s)</p>
                <p className="text-xs text-muted-foreground break-words">Séjournera : <span className="font-semibold text-foreground">{s.occupant_name ? `${s.occupant_name} (${s.occupant_phone})` : 'Moi'}</span></p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <StayStatusBadge status={s.status} />
                <PaymentStatusBadge status={s.payments[0]?.status} />
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-muted-foreground text-xs">Total</span>
              <span className="font-bold text-primary">{fmt(s.total_price)} FCFA</span>
            </div>
            {s.status === 'paid_awaiting_owner' && (
              <p className="mt-2 text-xs text-muted-foreground">SapSapHouse vérifie la disponibilité. Vous serez notifié dès la confirmation.</p>
            )}
            {['cancelled', 'refused'].includes(s.status) && <div className="mt-2"><RefundNote payment={s.payments.find(p => p.refund_amount != null)} /></div>}
            {s.status === 'refused' && s.refusal_reason && <p className="mt-2 text-xs text-destructive">Motif : {s.refusal_reason}</p>}
            {payable && s.hold_expires_at && (
              <p className="mt-2 flex items-center gap-1 text-xs text-secondary font-semibold">
                <Timer className="h-3.5 w-3.5" /> Dates protégées jusqu'à {new Date(s.hold_expires_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {payable && <Button size="sm" className="gap-1.5" onClick={() => setPaying(s)}><CreditCard className="h-3.5 w-3.5" /> Payer (simulation)</Button>}
              {s.receipts.map(r => (
                <Link key={r.id} to={`/recu/${r.id}`} state={{ fromAccount: true }}>
                  <Button size="sm" variant="outline" className="gap-1.5"><FileText className="h-3.5 w-3.5" /> {RECEIPT_KIND_LABEL[r.kind]}{r.version > 1 ? ` v${r.version}` : ''}</Button>
                </Link>
              ))}
              {canChangeOccupant(s, todayKey()) && <Button size="sm" variant="outline" onClick={() => openOccupant(s)}>Modifier la personne qui séjourne</Button>}
              {cancellable && <Button size="sm" variant="ghost" className="text-destructive ml-auto" onClick={() => openCancel(s)}>Annuler</Button>}
            </div>
          </Card>
        );
      })}

      <Dialog open={!!paying} onOpenChange={o => { if (!o) { setPaying(null); load(); } }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Paiement Mobile Money</DialogTitle>
            <DialogDescription>Simulation — aucun argent réel n'est transféré.</DialogDescription>
          </DialogHeader>
          {paying && (
            <SimulatedPaymentPanel
              stay={paying}
              defaultPhone={defaultPhone || paying.user_phone}
              receiptFromAccount
              onValidated={() => load()}
              onRestartBooking={() => { setPaying(null); load(); }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!cancelling} onOpenChange={o => { if (!o && !cancelBusy) setCancelling(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Annuler cette réservation ?</DialogTitle>
            <DialogDescription>{cancelling?.property_title} · {cancelling && fmtStayDate(cancelling.check_in)} → {cancelling && fmtStayDate(cancelling.check_out)}</DialogDescription>
          </DialogHeader>
          {!terms ? <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div> : (
            <div className="min-w-0 space-y-3 text-sm">
              <p className="text-foreground">{refundExplanation(terms)}</p>
              {terms.paid > 0 && (
                <dl className="space-y-1 rounded-xl border border-border bg-muted/40 p-3">
                  <div className="flex justify-between"><dt className="text-muted-foreground">Montant payé (simulation)</dt><dd className="tabular-nums">{fmt(terms.paid)} FCFA</dd></div>
                  {terms.retained > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Montant conservé</dt><dd className="tabular-nums">{fmt(terms.retained)} FCFA</dd></div>}
                  <div className="flex justify-between font-bold"><dt>Remboursement simulé</dt><dd className="tabular-nums text-primary">{fmt(terms.refund_amount)} FCFA</dd></div>
                </dl>
              )}
              <p className="text-xs text-muted-foreground">Mode test : aucun argent réel n'est transféré. <Link to="/remboursement-annulation" target="_blank" className="underline">Voir le barème</Link></p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button variant="outline" className="flex-1" onClick={() => setCancelling(null)} disabled={cancelBusy}>Garder ma réservation</Button>
                <Button variant="destructive" className="flex-1" onClick={confirmCancel} disabled={cancelBusy}>{cancelBusy ? 'Annulation…' : 'Confirmer l’annulation'}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Personne qui séjourne</DialogTitle>
            <DialogDescription>Modifiable jusqu’à la veille de l’arrivée.</DialogDescription>
          </DialogHeader>
          <OccupantFields forOther={forOther} occupant={occupant} onForOther={setForOther} onChange={setOccupant} />
          <Button onClick={saveOccupant} disabled={savingOccupant} className="w-full">{savingOccupant ? 'Enregistrement…' : 'Enregistrer'}</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
