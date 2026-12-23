import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Loader2, MessageSquare, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import RefBadge from '@/components/RefBadge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import {
  DEFAULT_HOST_PROFILE, HOST_QUALITIES, MOMO_OPERATORS, getHostProfile, saveHostProfile, validateHostProfile,
  fetchCustomRuleIds, splitByCustomRules, statusCounts, rulesSummary, type HostProfile,
} from '@/lib/hostService';
import { fetchMyProperties, type OwnerPropertyRow } from '../lib/ownerService';

const select = 'mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm';

export default function OwnerHostProfile() {
  const { user } = useAuth();
  const [host, setHost] = useState<HostProfile>(DEFAULT_HOST_PROFILE);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [props, setProps] = useState<OwnerPropertyRow[]>([]);
  const [customIds, setCustomIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmRules, setConfirmRules] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [h, list, { data: profile }] = await Promise.all([
        getHostProfile(user.id), fetchMyProperties(user.id),
        supabase.from('profiles').select('full_name, phone').eq('id', user.id).maybeSingle(),
      ]);
      setHost(h); setProps(list); setFullName(profile?.full_name ?? ''); setPhone(profile?.phone ?? '');
      setCustomIds(await fetchCustomRuleIds(list.map(p => p.id)));
      setFailed(false);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { void load(); }, [load]);

  const set = (patch: Partial<HostProfile>) => setHost(h => ({ ...h, ...patch }));

  const saveIdentity = async () => {
    if (!user) return;
    if (fullName.trim().length < 2) return toast.error('Indiquez votre nom.');
    if (phone.replace(/\D/g, '').length < 8) return toast.error('Indiquez votre numéro de téléphone.');
    const err = validateHostProfile(host);
    if (err) return toast.error(err);
    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').update({ full_name: fullName.trim(), phone: phone.trim() }).eq('id', user.id);
      if (error) throw new Error(error.message);
      await saveHostProfile(user.id, { quality: host.quality, momo_operator: host.momo_number ? host.momo_operator : null, momo_number: host.momo_number || null });
      toast.success('Profil enregistré');
    } catch (e: any) { toast.error(e?.message ?? 'Erreur'); }
    finally { setSaving(false); }
  };

  const askRules = () => {
    const err = validateHostProfile(host);
    if (err) return toast.error(err);
    setConfirmRules(true);
  };

  const saveRules = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await saveHostProfile(user.id, {
        default_min_nights: host.default_min_nights, default_check_in: host.default_check_in,
        default_check_out: host.default_check_out, house_rules: host.house_rules?.trim() || null,
      });
      toast.success('Règles par défaut enregistrées');
      setConfirmRules(false);
    } catch (e: any) { toast.error(e?.message ?? 'Erreur'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;
  if (failed) return (
    <Card className="p-8 text-center space-y-3">
      <p className="text-sm text-muted-foreground">Impossible de charger votre profil hôte.</p>
      <Button size="sm" onClick={() => { setLoading(true); void load(); }}>Réessayer</Button>
    </Card>
  );

  const { concerned, excluded } = splitByCustomRules(props, customIds);
  const counts = statusCounts(props);

  return (
    <div className="space-y-5 max-w-3xl">
      <h2 className="text-xl font-bold text-foreground flex items-center gap-2"><UserRound className="h-5 w-5 text-primary" /> Mon profil hôte</h2>

      <Card className="p-4 space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Coordonnées</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-foreground">Nom complet
            <Input className="mt-1" value={fullName} maxLength={100} onChange={e => setFullName(e.target.value)} />
          </label>
          <label className="text-xs font-medium text-foreground">Téléphone
            <Input className="mt-1" type="tel" value={phone} maxLength={30} onChange={e => setPhone(e.target.value)} />
          </label>
          <label className="text-xs font-medium text-foreground">E-mail
            <Input className="mt-1" value={user?.email ?? ''} readOnly disabled />
          </label>
          <label className="text-xs font-medium text-foreground">Vous êtes
            <select className={select} value={host.quality} onChange={e => set({ quality: e.target.value as any })}>
              {HOST_QUALITIES.map(q => <option key={q.value} value={q.value}>{q.label}</option>)}
            </select>
          </label>
        </div>
        <div className="border-t border-border pt-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Numéro Mobile Money</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-foreground">Opérateur
              <select className={select} value={host.momo_operator ?? ''} onChange={e => set({ momo_operator: (e.target.value || null) as any })}>
                <option value="">Choisir…</option>
                {MOMO_OPERATORS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-foreground">Numéro Mobile Money
              <Input className="mt-1" type="tel" maxLength={20} value={host.momo_number ?? ''} onChange={e => set({ momo_number: e.target.value })} />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">Ce numéro n'est jamais affiché aux clients : seuls vous et SapSapHouse le voyez.</p>
        </div>
        <Button onClick={saveIdentity} disabled={saving}>Enregistrer mon profil</Button>
      </Card>

      <Card className="p-4 space-y-3">
        <h3 className="text-sm font-semibold text-foreground">Mes biens par statut</h3>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {counts.map(c => (
            <li key={c.key} className="rounded-lg border border-border p-2 text-center">
              <span className="block text-xl font-bold text-foreground">{c.count}</span>
              <span className="block text-[11px] text-muted-foreground">{c.label}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-4 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Règles par défaut</h3>
          <p className="text-xs text-muted-foreground">Elles s'appliquent à tous vos biens, sauf ceux qui ont des « Règles propres à ce bien » (à régler dans le calendrier du bien).</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium text-foreground">Minimum de nuits
            <Input className="mt-1" type="number" min={1} max={90} value={host.default_min_nights} onChange={e => set({ default_min_nights: Number(e.target.value) })} />
          </label>
          <label className="text-xs font-medium text-foreground">Arrivée à partir de
            <Input className="mt-1" type="time" value={host.default_check_in} onChange={e => set({ default_check_in: e.target.value })} />
          </label>
          <label className="text-xs font-medium text-foreground">Départ avant
            <Input className="mt-1" type="time" value={host.default_check_out} onChange={e => set({ default_check_out: e.target.value })} />
          </label>
        </div>
        <label className="block text-xs font-medium text-foreground">Règlement de la maison
          <Textarea className="mt-1" rows={5} maxLength={2000} value={host.house_rules ?? ''} onChange={e => set({ house_rules: e.target.value })} />
        </label>
        <Button onClick={askRules} disabled={saving}>Enregistrer les règles</Button>
      </Card>

      <Card className="p-4 space-y-1">
        <h3 className="text-sm font-semibold text-foreground">Forfaits à l'heure</h3>
        <p className="text-sm text-muted-foreground">
          {host.hourly_enabled
            ? 'Option activée par SapSapHouse : ajoutez vos forfaits depuis « Mes biens », bouton « Forfaits à l’heure ».'
            : 'Option non activée. Elle est accordée par SapSapHouse, sur demande.'}
        </p>
      </Card>

      <div className="grid grid-cols-2 gap-2 md:hidden">
        <Link to="/proprietaire/messages"><Button variant="outline" className="w-full gap-1.5"><MessageSquare className="h-4 w-4" /> Messages</Button></Link>
        <Link to="/proprietaire/analyses"><Button variant="outline" className="w-full gap-1.5"><BarChart3 className="h-4 w-4" /> Analyses</Button></Link>
      </div>

      <Dialog open={confirmRules} onOpenChange={setConfirmRules}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Appliquer ces règles ?</DialogTitle>
            <DialogDescription>
              {rulesSummary({ min_nights: host.default_min_nights, check_in_time: host.default_check_in, check_out_time: host.default_check_out })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <p className="font-semibold text-foreground">Biens concernés ({concerned.length})</p>
              {concerned.length === 0 ? <p className="text-muted-foreground">Aucun bien pour le moment.</p> : (
                <ul className="mt-1 space-y-1">
                  {concerned.map(p => <li key={p.id} className="text-foreground">{p.title} <RefBadge refCode={p.ref_code} /></li>)}
                </ul>
              )}
            </div>
            {excluded.length > 0 && (
              <div>
                <p className="font-semibold text-foreground">Non concernés : règles propres au bien ({excluded.length})</p>
                <ul className="mt-1 space-y-1">
                  {excluded.map(p => <li key={p.id} className="text-muted-foreground">{p.title} <RefBadge refCode={p.ref_code} /></li>)}
                </ul>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRules(false)}>Annuler</Button>
            <Button onClick={saveRules} disabled={saving}>Confirmer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
