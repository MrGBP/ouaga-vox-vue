import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Inbox, Loader2, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { listContactRequests, setContactStatus, whatsappUrl, CONTACT_STATUS_LABEL, type ContactStatus } from '@/lib/siteContent';

const STATUSES: ContactStatus[] = ['new', 'in_progress', 'done'];
const tone: Record<ContactStatus, string> = { new: 'bg-destructive text-destructive-foreground', in_progress: 'bg-secondary text-secondary-foreground', done: 'bg-muted text-muted-foreground' };

export default function AdminContactRequests() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const filter = (params.get('etat') ?? '') as ContactStatus | '';
  const q = (params.get('q') ?? '').trim().toLowerCase();
  const setParam = (k: string, v: string) => setParams(prev => { const p = new URLSearchParams(prev); if (v) p.set(k, v); else p.delete(k); return p; }, { replace: true });

  const list = useQuery({ queryKey: ['contact-requests'], queryFn: listContactRequests });
  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ContactStatus }) => setContactStatus(id, status),
    onSuccess: () => { toast.success('État mis à jour'); void qc.invalidateQueries({ queryKey: ['contact-requests'] }); },
    onError: (e: any) => toast.error(e?.message ?? 'Action impossible. Réessayez.'),
  });
  const all = list.data ?? [];
  const shown = all.filter(r => (!filter || r.status === filter)
    && (!q || `${r.ticket_number} ${r.name} ${r.phone} ${r.subject} ${r.property_ref ?? ''}`.toLowerCase().includes(q)));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><Inbox className="h-5 w-5" /> Demandes de contact</h1>
        <p className="text-sm text-muted-foreground">Demandes de contact et avis envoyés à SapSapHouse.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setParam('etat', '')} className={`h-9 rounded-lg px-3 text-xs font-semibold ${!filter ? 'bg-primary text-primary-foreground' : 'bg-card border border-border'}`}>Toutes ({all.length})</button>
        {STATUSES.map(s => (
          <button key={s} onClick={() => setParam('etat', s)} className={`h-9 rounded-lg px-3 text-xs font-semibold ${filter === s ? 'bg-primary text-primary-foreground' : 'bg-card border border-border'}`}>{CONTACT_STATUS_LABEL[s]} ({all.filter(r => r.status === s).length})</button>
        ))}
        <input aria-label="Rechercher une demande" placeholder="Numéro, nom, téléphone…" value={params.get('q') ?? ''} onChange={e => setParam('q', e.target.value)}
          className="h-9 min-w-[200px] flex-1 rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-primary" />
      </div>
      {list.isLoading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p>}
      {list.isError && <p className="text-sm text-destructive">Les demandes n'ont pas pu être chargées. <button className="underline" onClick={() => list.refetch()}>Réessayer</button></p>}
      {list.isSuccess && shown.length === 0 && <p className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">Aucune demande.</p>}
      <ul className="space-y-3">
        {shown.map(r => {
          const wa = whatsappUrl(r.phone.replace(/\D/g, '').length === 8 ? `226${r.phone}` : r.phone, `Bonjour ${r.name}, ici SapSapHouse au sujet de votre demande ${r.ticket_number}.`);
          return (
            <li key={r.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-foreground">{r.ticket_number}</span>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${tone[r.status]}`}>{CONTACT_STATUS_LABEL[r.status]}</span>
                <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                <span className="text-xs font-semibold text-foreground">{r.subject}</span>
                {r.property_ref && <span className="text-xs text-muted-foreground">Bien {r.property_ref}</span>}
              </div>
              <p className="mt-2 text-sm text-foreground">{r.name} · <a href={`tel:${r.phone.replace(/\s/g, '')}`} className="underline">{r.phone}</a>{r.email && <> · <a href={`mailto:${r.email}`} className="underline break-all">{r.email}</a></>}</p>
              <p className="mt-2 whitespace-pre-line break-words text-sm text-muted-foreground">{r.message}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {STATUSES.filter(s => s !== r.status).map(s => (
                  <button key={s} disabled={move.isPending} onClick={() => move.mutate({ id: r.id, status: s })} className="h-9 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50">Marquer « {CONTACT_STATUS_LABEL[s]} »</button>
                ))}
                {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-semibold text-white"><MessageCircle className="h-3.5 w-3.5" /> Répondre sur WhatsApp</a>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
