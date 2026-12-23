import RefBadge from '@/components/RefBadge';
import { nightlyPrice } from '@/lib/pricing';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, Phone, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import PropertyImage from '@/components/PropertyImage';
import { useAuth } from '@/hooks/useAuth';
import { REVIEWABLE_STATUSES } from '@/lib/agentAccess';
import {
  DUPLICATE_REASON_LABEL, fetchOpenDuplicateAlerts, resolveDuplicateAlert,
  type DuplicateAlert, type DuplicateListing,
} from '@/lib/duplicateAlerts';

const STATUS_LABEL: Record<string, string> = {
  pending: 'En attente', reviewing: 'En revue', corrections: 'À corriger',
  published: 'En ligne', paused: 'En pause', rented: 'Loué',
};

/** Possible duplicate listings held by different owners; staff keeps both or cancels one. */
export default function DuplicateAlerts({ onChanged }: { onChanged?: () => void }) {
  const { isAdmin, isAgent } = useAuth();
  const canDecide = isAdmin || isAgent;
  const qc = useQueryClient();
  const { data: alerts = [] } = useQuery({ queryKey: ['duplicate-alerts'], queryFn: fetchOpenDuplicateAlerts });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (alerts.length === 0) return null;

  const decide = async (alert: DuplicateAlert, decision: 'distinct' | 'duplicate', remove?: DuplicateListing) => {
    if (remove && !window.confirm(`Annuler l'annonce « ${remove.title} » ? Elle sera refusée comme doublon.`)) return;
    setBusy(true);
    try {
      await resolveDuplicateAlert(alert.id, decision, remove?.id, notes[alert.id]);
      toast.success(decision === 'distinct' ? 'Alerte levée : les deux annonces sont conservées' : 'Annonce annulée comme doublon');
      await qc.invalidateQueries({ queryKey: ['duplicate-alerts'] });
      onChanged?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action impossible');
    } finally { setBusy(false); }
  };

  const listing = (alert: DuplicateAlert, p: DuplicateListing | null, label: string) => {
    if (!p) return null;
    const c = alert.contacts[p.id];
    const contact = c ? [c.owner_name, c.whatsapp && `WhatsApp ${c.whatsapp}`, c.phone && `Tél. ${c.phone}`].filter(Boolean).join(' · ') : '';
    const canCancel = isAdmin || (REVIEWABLE_STATUSES as readonly string[]).includes(p.admin_status);
    return (
      <div className="flex-1 min-w-0 rounded-lg border bg-card p-2.5 space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <div className="flex gap-2.5">
          <div className="w-16 h-14 rounded-md overflow-hidden bg-muted shrink-0">
            <PropertyImage src={p.images?.[0]} alt={p.title} className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{p.title}</p>
            <div><RefBadge refCode={p.ref_code} className="text-[11px] text-primary" /></div>
            <p className="text-xs text-muted-foreground truncate">{p.type} · {p.quartier} · {p.address}</p>
            <p className="text-xs">
              <span className="font-bold text-primary">{nightlyPrice(p).toLocaleString('fr-FR')} FCFA / nuit</span>
              <span className="text-muted-foreground"> · {STATUS_LABEL[p.admin_status] ?? p.admin_status} · posté le {new Date(p.created_at).toLocaleDateString('fr-FR')}</span>
            </p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground flex items-start gap-1.5">
          <Phone className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span>Propriétaire (privé) : {contact || 'non renseigné'}</span>
        </p>
        {canDecide && canCancel && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => decide(alert, 'duplicate', p)}
            className="gap-1.5 text-red-600 border-red-200 hover:text-red-700 hover:bg-red-50">
            <X className="h-4 w-4" /> Annuler cette annonce
          </Button>
        )}
      </div>
    );
  };

  return (
    <section aria-label="Doublons possibles" className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-3">
      <div className="flex items-start gap-2">
        <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-bold text-amber-900">Doublons possibles ({alerts.length})</h3>
          <p className="text-xs text-amber-900/80">Ces annonces semblent décrire le même bien avec des propriétaires différents. L'annonce la plus récente ne peut pas être publiée tant que vous n'avez pas décidé.</p>
        </div>
      </div>
      {alerts.map(alert => (
        <div key={alert.id} className="rounded-lg bg-background/70 border border-amber-200 p-2.5 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {alert.reasons.map(r => (
              <span key={r} className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                {DUPLICATE_REASON_LABEL[r] ?? r}
              </span>
            ))}
          </div>
          <div className="flex flex-col md:flex-row gap-2.5">
            {listing(alert, alert.property, 'Nouvelle annonce')}
            {listing(alert, alert.original, 'Annonce déjà enregistrée')}
          </div>
          {canDecide && (
            <div className="flex flex-col sm:flex-row gap-2">
              <input value={notes[alert.id] ?? ''} maxLength={500} aria-label="Motif de la décision"
                onChange={e => setNotes(n => ({ ...n, [alert.id]: e.target.value }))}
                placeholder="Motif (facultatif)" className="form-input flex-1 text-sm" />
              <Button size="sm" disabled={busy} onClick={() => decide(alert, 'distinct')}
                className="gap-1.5 bg-green-600 hover:bg-green-700 text-white">
                <Check className="h-4 w-4" /> Valider : biens différents
              </Button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
