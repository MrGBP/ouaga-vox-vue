import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, BedDouble, CalendarDays, CalendarOff, Eye, EyeOff, Loader2, Pencil, Plus, Share2, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import RefBadge from '@/components/RefBadge';
import PropertyImage from '@/components/PropertyImage';
import { useAuth } from '@/hooks/useAuth';
import { useOwnerActivity } from '@/hooks/useOwnerActivity';
import { nightlyPrice } from '@/lib/pricing';
import { listingShareUrl } from '@/lib/listingTitle';
import { listOwnerStays, subscribeStays, type StayBundle } from '@/lib/paymentsService';
import { fmtStayDate } from '@/components/payment/StayBadges';
import { getHostProfile, type HostProfile } from '@/lib/hostService';
import { ownerTodo, monthSummary, upcomingArrivals } from '@/lib/ownerDashboard';
import { fetchMyProperties, fetchMyPropertyIds, ADMIN_STATUS_LABEL, ownerSetPause, type OwnerPropertyRow } from '../lib/ownerService';
import { supabase } from '@/integrations/supabase/client';
import BlockedDatesModal from '../components/BlockedDatesModal';
import QuickPriceDialog from '../components/QuickPriceDialog';

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

export default function OwnerDashboard() {
  const { user } = useAuth();
  const activity = useOwnerActivity(user?.id);
  const [unread, setUnread] = useState(0);
  const [props, setProps] = useState<OwnerPropertyRow[]>([]);
  const [stays, setStays] = useState<StayBundle[]>([]);
  const [host, setHost] = useState<HostProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [priceFor, setPriceFor] = useState<OwnerPropertyRow | null>(null);
  const [blockFor, setBlockFor] = useState<OwnerPropertyRow | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [p, ids, h] = await Promise.all([fetchMyProperties(user.id), fetchMyPropertyIds(user.id), getHostProfile(user.id)]);
      setProps(p); setHost(h); setStays(await listOwnerStays(ids)); setFailed(false);
      const { data: n } = await (supabase as any).rpc('owner_unread_message_count');
      setUnread(Number(n) || 0);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { void load(); }, [load, activity]);
  useEffect(() => subscribeStays('owner-dashboard', () => { void load(); }), [load]);

  const today = useMemo(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, []);
  const todo = useMemo(() => ownerTodo({ props, stays, unreadMessages: unread, momoMissing: !host?.momo_number }), [props, stays, unread, host]);
  const arrivals = useMemo(() => upcomingArrivals(stays, today), [stays, today]);
  const month = useMemo(() => monthSummary(stays, today), [stays, today]);

  const toggle = async (p: OwnerPropertyRow) => {
    if (!user) return;
    const pause = p.admin_status === 'published';
    try {
      await ownerSetPause(p.id, user.id, pause);
      toast.success(pause ? 'Bien masqué des recherches' : 'Bien envoyé en validation pour être remis en ligne');
      await load();
    } catch (e: any) { toast.error(e?.message ?? 'Erreur'); }
  };

  const share = async (p: OwnerPropertyRow) => {
    const url = listingShareUrl(p, window.location.origin);
    try {
      if (navigator.share) await navigator.share({ title: p.title, url });
      else { await navigator.clipboard.writeText(url); toast.success('Lien copié'); }
    } catch { /* partage annulé */ }
  };

  if (loading) return <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;
  if (failed) return (
    <Card className="p-8 text-center space-y-3">
      <p className="text-sm text-muted-foreground">Impossible de charger votre tableau de bord.</p>
      <Button size="sm" onClick={() => { setLoading(true); void load(); }}>Réessayer</Button>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-xl font-bold text-foreground">Tableau de bord</h2>
        <Link to="/proprietaire/biens?new=1"><Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> Publier un bien</Button></Link>
      </div>

      <section aria-labelledby="todo-title" className="space-y-2">
        <h3 id="todo-title" className="text-base font-semibold text-foreground">À faire</h3>
        {todo.length === 0 ? (
          <Card className="p-4 text-sm text-muted-foreground">Rien à traiter pour le moment.</Card>
        ) : (
          <ul className="space-y-2">
            {todo.map(t => (
              <li key={t.key}>
                <Link to={t.to} className="flex items-center gap-3 rounded-xl border border-secondary/50 bg-secondary/5 p-3 hover:bg-secondary/10">
                  <AlertCircle className="h-5 w-5 shrink-0 text-secondary" />
                  <span className="min-w-0 flex-1 text-sm font-medium text-foreground">{t.label}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="props-title" className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 id="props-title" className="text-base font-semibold text-foreground">Mes biens</h3>
          <Link to="/proprietaire/biens" className="text-xs text-primary hover:underline flex items-center gap-1">Tout gérer <ArrowRight className="h-3 w-3" /></Link>
        </div>
        {props.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            Aucun bien pour le moment. <Link to="/proprietaire/biens?new=1" className="text-primary underline">Publier mon premier bien</Link>
          </Card>
        ) : (
          <ul className="space-y-2">
            {props.map(p => (
              <li key={p.id}>
                <Card className="p-3">
                  <div className="flex items-start gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                      <PropertyImage src={p.images?.[0]} alt="" className="h-full w-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h4 className="text-sm font-semibold text-foreground break-words">{p.title}</h4>
                        <Badge variant="outline" className={`${ADMIN_STATUS_LABEL[p.admin_status].color} text-[10px]`}>{ADMIN_STATUS_LABEL[p.admin_status].label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground"><RefBadge refCode={p.ref_code} /> · {p.quartier}</p>
                      <p className="text-sm font-bold text-primary">{fmt(nightlyPrice(p))} FCFA / nuit
                        {!!p.room_count && <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground"><BedDouble className="h-3 w-3" /> {p.room_count} chambre{p.room_count > 1 ? 's' : ''} à louer</span>}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border pt-2">
                    <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setPriceFor(p)}><Tag className="h-3 w-3" /> Modifier le prix</Button>
                    <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setBlockFor(p)}><CalendarOff className="h-3 w-3" /> Bloquer des dates</Button>
                    {(p.admin_status === 'published' || p.admin_status === 'paused') && (
                      <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => toggle(p)}>
                        {p.admin_status === 'published' ? <><EyeOff className="h-3 w-3" /> Masquer</> : <><Eye className="h-3 w-3" /> Remettre en ligne</>}
                      </Button>
                    )}
                    {p.admin_status === 'published' && <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => share(p)}><Share2 className="h-3 w-3" /> Partager</Button>}
                    <Link to={`/proprietaire/calendrier?bien=${p.id}`}><Button size="sm" variant="outline" className="gap-1.5 text-xs"><CalendarDays className="h-3 w-3" /> Calendrier</Button></Link>
                    <Link to={`/proprietaire/biens?modifier=${p.id}`}><Button size="sm" variant="ghost" className="gap-1.5 text-xs"><Pencil className="h-3 w-3" /> Modifier</Button></Link>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="arrivals-title" className="space-y-2">
        <h3 id="arrivals-title" className="text-base font-semibold text-foreground">Prochaines arrivées</h3>
        {arrivals.length === 0 ? (
          <Card className="p-4 text-sm text-muted-foreground">Aucune arrivée confirmée à venir.</Card>
        ) : (
          <Card className="divide-y divide-border">
            {arrivals.map(s => (
              <div key={s.id} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground break-words">{s.property_title}</p>
                  <p className="text-xs text-muted-foreground">{s.occupant_name || s.user_name} · {s.nights} nuit{s.nights > 1 ? 's' : ''}</p>
                </div>
                <span className="shrink-0 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{fmtStayDate(s.check_in)}</span>
              </div>
            ))}
          </Card>
        )}
      </section>

      <section aria-labelledby="month-title" className="space-y-2">
        <h3 id="month-title" className="text-base font-semibold text-foreground">Ce mois-ci</h3>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Séjours confirmés" value={String(month.stays)} />
          <Stat label="Nuits réservées" value={String(month.nights)} />
          <Stat label="Montant confirmé" value={`${fmt(month.amount)} FCFA`} />
        </div>
        <p className="text-[11px] text-muted-foreground">Paiements en mode simulation : aucun versement réel n'est encore effectué.</p>
      </section>

      {user && priceFor && (
        <QuickPriceDialog open propertyId={priceFor.id} title={priceFor.title} currentPrice={nightlyPrice(priceFor)} published={priceFor.admin_status === 'published'}
          onClose={changed => { setPriceFor(null); if (changed) void load(); }} />
      )}
      {user && blockFor && (
        <BlockedDatesModal open propertyId={blockFor.id} propertyTitle={blockFor.title} ownerId={user.id} onClose={() => setBlockFor(null)} />
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-base sm:text-xl font-bold text-foreground break-words">{value}</div>
    </Card>
  );
}
