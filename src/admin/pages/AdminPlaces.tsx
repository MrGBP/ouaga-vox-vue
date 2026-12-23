import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPinned, Plus, Trash2, Pencil, Check, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAllCountryConfigs } from '@/hooks/useCountryConfig';
import { POI_TYPES } from '@/lib/propertyPoisService';
import {
  listOfficialQuartiers, addOfficialQuartier, updateOfficialQuartier, deleteOfficialQuartier,
  listOfficialPois, addOfficialPoi, updateOfficialPoi, deleteOfficialPoi, listUnlistedQuartiers,
  formPoiType, poiTypeLabel, type OfficialQuartier, type OfficialPoi,
} from '@/lib/officialPlaces';

const input = 'h-9 px-2.5 rounded-lg border border-border bg-card text-xs outline-none focus:border-primary';
const num = (v: string) => (v.trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export default function AdminPlaces() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const setParam = (key: string, value: string) => setParams(prev => {
    const p = new URLSearchParams(prev);
    if (value) p.set(key, value); else p.delete(key);
    return p;
  }, { replace: true });
  const tab = params.get('onglet') === 'lieux' ? 'lieux' : 'quartiers';
  const country = (params.get('pays') ?? 'BF').toUpperCase();
  const city = params.get('ville') ?? '';
  const q = (params.get('q') ?? '').trim().toLowerCase();

  const { data: countries = [] } = useAllCountryConfigs();
  const quartiers = useQuery({ queryKey: ['official-quartiers'], queryFn: listOfficialQuartiers });
  const pois = useQuery({ queryKey: ['official-pois'], queryFn: listOfficialPois });
  const all = quartiers.data ?? [];
  const unlisted = useQuery({
    queryKey: ['unlisted-quartiers', all.length], queryFn: () => listUnlistedQuartiers(all), enabled: quartiers.isSuccess,
  });

  const inCountry = useMemo(() => all.filter(l => l.country_code === country), [all, country]);
  const cities = useMemo(() => [...new Set(inCountry.map(l => l.city))].sort((a, b) => a.localeCompare(b)), [inCountry]);
  const shownQuartiers = inCountry.filter(l => (!city || l.city === city) && (!q || l.quartier.toLowerCase().includes(q)));
  const countryQuartierNames = useMemo(() => new Set(inCountry.filter(l => !city || l.city === city).map(l => l.quartier.toLowerCase())), [inCountry, city]);
  // A place whose neighbourhood is not in the official list stays manageable when no city is chosen.
  const shownPois = (pois.data ?? []).filter(p =>
    (countryQuartierNames.has(p.quartier.toLowerCase()) || (!city && !all.some(l => same(l.quartier, p.quartier))))
    && (!q || p.name.toLowerCase().includes(q) || p.quartier.toLowerCase().includes(q)));

  const refresh = () => { void qc.invalidateQueries({ queryKey: ['official-quartiers'] }); void qc.invalidateQueries({ queryKey: ['official-pois'] }); void qc.invalidateQueries({ queryKey: ['unlisted-quartiers'] }); void qc.invalidateQueries({ queryKey: ['official-pois-near'] }); void qc.invalidateQueries({ queryKey: ['form-locations'] }); };
  const run = useMutation({
    mutationFn: async (job: { act: () => Promise<void>; done: string }) => { await job.act(); return job.done; },
    onSuccess: done => { toast.success(done); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? 'Action impossible. Réessayez.'),
  });
  const countryName = countries.find(c => c.code === country)?.name ?? inCountry[0]?.country_name ?? country;

  // ── Add forms ──
  const [nq, setNq] = useState({ city: '', quartier: '', quartier_short_name: '', arrondissement: '', lat: '', lng: '' });
  const [np, setNp] = useState({ name: '', type: 'transport', quartier: '', lat: '', lng: '' });
  const addQuartier = (e: React.FormEvent) => {
    e.preventDefault();
    const cityName = (nq.city || city).trim();
    if (!cityName || !nq.quartier.trim()) { toast.error('Indiquez la ville et le nom du quartier.'); return; }
    run.mutate({
      act: () => addOfficialQuartier({ country_code: country, country_name: countryName, city: cityName, quartier: nq.quartier, quartier_short_name: nq.quartier_short_name.trim(), arrondissement: num(nq.arrondissement), lat: num(nq.lat), lng: num(nq.lng) }),
      done: `Quartier « ${nq.quartier.trim()} » ajouté`,
    }, { onSuccess: () => setNq({ city: nq.city, quartier: '', quartier_short_name: '', arrondissement: '', lat: '', lng: '' }) });
  };
  const pickPoiQuartier = (name: string) => {
    const l = inCountry.find(x => x.quartier === name && (!city || x.city === city));
    setNp(p => ({ ...p, quartier: name, lat: l?.lat != null ? String(l.lat) : p.lat, lng: l?.lng != null ? String(l.lng) : p.lng }));
  };
  const addPoi = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = num(np.lat), lng = num(np.lng);
    if (!np.name.trim() || !np.quartier) { toast.error('Indiquez le nom du lieu et son quartier.'); return; }
    if (lat == null || lng == null) { toast.error('Indiquez la position du lieu (latitude et longitude).'); return; }
    run.mutate({
      act: () => addOfficialPoi({ name: np.name, type: np.type, quartier: np.quartier, latitude: lat, longitude: lng }),
      done: `Lieu « ${np.name.trim()} » ajouté`,
    }, { onSuccess: () => setNp(p => ({ ...p, name: '' })) });
  };

  // ── Inline edit ──
  const [editQ, setEditQ] = useState<{ id: string; quartier: string; quartier_short_name: string; arrondissement: string; lat: string; lng: string } | null>(null);
  const [cityDrafts, setCityDrafts] = useState<Record<string, string>>({});
  const [editP, setEditP] = useState<{ id: string; name: string; type: string; lat: string; lng: string } | null>(null);
  const saveQuartier = () => {
    if (!editQ) return;
    if (!editQ.quartier.trim()) { toast.error('Le nom du quartier est obligatoire.'); return; }
    run.mutate({
      act: () => updateOfficialQuartier(editQ.id, { quartier: editQ.quartier.trim(), quartier_short_name: editQ.quartier_short_name.trim(), arrondissement: num(editQ.arrondissement), lat: num(editQ.lat), lng: num(editQ.lng) }),
      done: 'Quartier mis à jour',
    }, { onSuccess: () => setEditQ(null) });
  };
  const savePoi = () => {
    if (!editP) return;
    const lat = num(editP.lat), lng = num(editP.lng);
    if (!editP.name.trim() || lat == null || lng == null) { toast.error('Le nom et la position du lieu sont obligatoires.'); return; }
    run.mutate({
      act: () => updateOfficialPoi(editP.id, { name: editP.name.trim(), type: editP.type, latitude: lat, longitude: lng }),
      done: 'Lieu mis à jour',
    }, { onSuccess: () => setEditP(null) });
  };
  const removeQuartier = (l: OfficialQuartier) => {
    if (!confirm(`Supprimer le quartier « ${l.quartier} » (${l.city}) de la liste officielle ? Les biens déjà enregistrés gardent ce nom.`)) return;
    run.mutate({ act: () => deleteOfficialQuartier(l.id), done: 'Quartier supprimé' });
  };
  const removePoi = (p: OfficialPoi) => {
    if (!confirm(`Supprimer le lieu « ${p.name} » de la liste officielle ?`)) return;
    run.mutate({ act: () => deleteOfficialPoi(p.id), done: 'Lieu supprimé' });
  };

  const loading = tab === 'quartiers' ? quartiers.isLoading : pois.isLoading || quartiers.isLoading;
  const failed = tab === 'quartiers' ? quartiers.isError : pois.isError || quartiers.isError;
  const unlistedHere = (unlisted.data ?? []).filter(u => u.country_code === country);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><MapPinned size={20} /> Quartiers et lieux proches</h1>
        <p className="text-xs text-muted-foreground">La liste officielle proposée dans le formulaire des biens. Un quartier absent peut toujours être saisi avec « Autre ».</p>
      </div>

      <div className="flex gap-1.5" role="tablist">
        {([['quartiers', 'Quartiers'], ['lieux', 'Lieux proches']] as const).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setParam('onglet', key === 'quartiers' ? '' : key)}
            className={`px-3 h-8 rounded-full text-xs font-medium border ${tab === key ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border hover:bg-muted'}`}>{label}</button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <select aria-label="Pays" value={country} onChange={e => { setParam('pays', e.target.value === 'BF' ? '' : e.target.value); setParam('ville', ''); }} className={input}>
          {(countries.length ? countries.map(c => ({ code: c.code, name: c.name })) : [{ code: country, name: countryName }]).map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <select aria-label="Ville" value={city} onChange={e => setParam('ville', e.target.value)} className={input}>
          <option value="">Toutes les villes</option>
          {cities.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <input type="search" aria-label="Rechercher" value={params.get('q') ?? ''} onChange={e => setParam('q', e.target.value)}
          placeholder={tab === 'quartiers' ? 'Rechercher un quartier' : 'Rechercher un lieu ou un quartier'} className={`${input} flex-1 min-w-[180px]`} />
      </div>

      {failed ? (
        <div role="alert" className="rounded-xl border border-border bg-card p-6 text-sm">
          Impossible de charger la liste. <button className="underline font-semibold" onClick={() => { void quartiers.refetch(); void pois.refetch(); }}>Réessayer</button>
        </div>
      ) : loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
      ) : tab === 'quartiers' ? (
        <>
          <section aria-label="Noms courts des villes" className="rounded-xl border border-border bg-card p-3 space-y-3">
            <h2 className="text-sm font-semibold">Noms courts des villes</h2>
            <p className="text-xs text-muted-foreground">Facultatifs. Si le nom court est vide, les cartes affichent le nom complet. Aucune abréviation automatique.</p>
            {cities.filter(c => !city || c === city).map(c => {
              const row = inCountry.find(l => l.city === c)!;
              return <div key={c} className="flex flex-wrap items-center gap-2">
                <label htmlFor={`city-short-${row.id}`} className="min-w-32 text-xs font-medium">{c}</label>
                <input id={`city-short-${row.id}`} aria-label={`Nom court de ${c}`} maxLength={80} value={cityDrafts[c] ?? row.city_short_name ?? ''} onChange={e => setCityDrafts(d => ({ ...d, [c]: e.target.value }))} className={input} placeholder="Nom complet par défaut" />
                <button disabled={run.isPending} onClick={() => run.mutate({ act: () => updateOfficialQuartier(row.id, { city_short_name: (cityDrafts[c] ?? row.city_short_name ?? '').trim() }), done: 'Nom court de la ville enregistré' })} className="h-9 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">Enregistrer {c}</button>
              </div>;
            })}
          </section>
          <form onSubmit={addQuartier} className="rounded-xl border border-border bg-card p-3 flex flex-wrap items-end gap-2">
            <label className="text-[11px] font-semibold space-y-1">Ville
              <input list="official-cities" aria-label="Ville du nouveau quartier" value={nq.city || city} onChange={e => setNq({ ...nq, city: e.target.value })} placeholder="Ouagadougou" className={`${input} block w-40`} />
              <datalist id="official-cities">{cities.map(c => <option key={c} value={c} />)}</datalist>
            </label>
            <label className="text-[11px] font-semibold space-y-1">Quartier
              <input aria-label="Nom du nouveau quartier" value={nq.quartier} onChange={e => setNq({ ...nq, quartier: e.target.value })} placeholder="Nom du quartier" className={`${input} block w-44`} />
            </label>
            <label className="text-[11px] font-semibold space-y-1">Nom court du quartier
              <input aria-label="Nom court du nouveau quartier" maxLength={80} value={nq.quartier_short_name} onChange={e => setNq({ ...nq, quartier_short_name: e.target.value })} placeholder="Facultatif" className={`${input} block w-40`} />
            </label>
            <label className="text-[11px] font-semibold space-y-1">Arrondissement
              <input aria-label="Arrondissement" inputMode="numeric" value={nq.arrondissement} onChange={e => setNq({ ...nq, arrondissement: e.target.value })} placeholder="—" className={`${input} block w-24`} />
            </label>
            <label className="text-[11px] font-semibold space-y-1">Latitude
              <input aria-label="Latitude du quartier" inputMode="decimal" value={nq.lat} onChange={e => setNq({ ...nq, lat: e.target.value })} placeholder="12.3714" className={`${input} block w-28`} />
            </label>
            <label className="text-[11px] font-semibold space-y-1">Longitude
              <input aria-label="Longitude du quartier" inputMode="decimal" value={nq.lng} onChange={e => setNq({ ...nq, lng: e.target.value })} placeholder="-1.5197" className={`${input} block w-28`} />
            </label>
            <button type="submit" disabled={run.isPending} className="h-9 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"><Plus size={14} /> Ajouter le quartier</button>
            <p className="basis-full text-[10px] text-muted-foreground">La position centre la carte du formulaire sur le quartier ; sans elle, la personne place elle-même le repère.</p>
          </form>

          {unlistedHere.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2">
              <p className="text-xs font-semibold text-amber-900">Quartiers saisis avec « Autre », absents de la liste officielle</p>
              <ul className="space-y-1.5">
                {unlistedHere.map(u => (
                  <li key={`${u.city}|${u.quartier}`} className="flex flex-wrap items-center gap-2 text-xs text-amber-950">
                    <span className="font-semibold">{u.quartier}</span>
                    <span>{u.city || 'Ville non renseignée'} · {u.listings} bien{u.listings > 1 ? 's' : ''}</span>
                    {u.city && (
                      <button disabled={run.isPending} onClick={() => run.mutate({
                        act: () => addOfficialQuartier({ country_code: country, country_name: countryName, city: u.city, quartier: u.quartier, arrondissement: null, lat: Number.isFinite(u.lat) ? u.lat : null, lng: Number.isFinite(u.lng) ? u.lng : null }),
                        done: `Quartier « ${u.quartier} » ajouté à la liste officielle`,
                      })} className="h-7 px-2 rounded-md border border-amber-400 bg-white font-semibold hover:bg-amber-100 disabled:opacity-50">Ajouter à la liste officielle</button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-border bg-card overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted"><tr>
                <th className="text-left p-2.5">Quartier</th><th className="text-left p-2.5">Nom court</th><th className="text-left p-2.5">Ville</th><th className="text-left p-2.5">Arrond.</th>
                <th className="text-left p-2.5">Position</th><th className="text-left p-2.5">Proposé</th><th className="text-right p-2.5">Actions</th>
              </tr></thead>
              <tbody>
                {shownQuartiers.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Aucun quartier ne correspond.</td></tr>}
                {shownQuartiers.map(l => editQ?.id === l.id ? (
                  <tr key={l.id} className="border-t border-border bg-muted/40">
                    <td className="p-2"><input aria-label="Nom du quartier" value={editQ.quartier} onChange={e => setEditQ({ ...editQ, quartier: e.target.value })} className={`${input} w-40`} /></td>
                    <td className="p-2"><input aria-label="Nom court du quartier" maxLength={80} value={editQ.quartier_short_name} onChange={e => setEditQ({ ...editQ, quartier_short_name: e.target.value })} placeholder="Nom complet par défaut" className={`${input} w-40`} /></td>
                    <td className="p-2 text-muted-foreground">{l.city}</td>
                    <td className="p-2"><input aria-label="Arrondissement" value={editQ.arrondissement} onChange={e => setEditQ({ ...editQ, arrondissement: e.target.value })} className={`${input} w-16`} /></td>
                    <td className="p-2"><div className="flex gap-1">
                      <input aria-label="Latitude" value={editQ.lat} onChange={e => setEditQ({ ...editQ, lat: e.target.value })} className={`${input} w-24`} />
                      <input aria-label="Longitude" value={editQ.lng} onChange={e => setEditQ({ ...editQ, lng: e.target.value })} className={`${input} w-24`} />
                    </div></td>
                    <td className="p-2" />
                    <td className="p-2 text-right"><div className="inline-flex gap-1">
                      <button aria-label="Enregistrer" disabled={run.isPending} onClick={saveQuartier} className="p-1.5 rounded bg-primary text-primary-foreground"><Check size={13} /></button>
                      <button aria-label="Annuler" onClick={() => setEditQ(null)} className="p-1.5 rounded hover:bg-muted"><X size={13} /></button>
                    </div></td>
                  </tr>
                ) : (
                  <tr key={l.id} className="border-t border-border hover:bg-muted/40">
                    <td className="p-2.5 font-medium">{l.quartier}</td>
                    <td className="p-2.5 text-muted-foreground">{l.quartier_short_name || '—'}</td>
                    <td className="p-2.5 text-muted-foreground">{l.city}</td>
                    <td className="p-2.5 text-muted-foreground">{l.arrondissement ?? '—'}</td>
                    <td className="p-2.5 text-muted-foreground">{l.lat != null && l.lng != null ? `${Number(l.lat).toFixed(4)}, ${Number(l.lng).toFixed(4)}` : 'À placer'}</td>
                    <td className="p-2.5">
                      <button disabled={run.isPending} aria-pressed={l.active} onClick={() => run.mutate({ act: () => updateOfficialQuartier(l.id, { active: !l.active }), done: l.active ? 'Quartier masqué du formulaire' : 'Quartier proposé dans le formulaire' })}
                        className={`px-2 h-6 rounded-full text-[11px] font-semibold ${l.active ? 'bg-emerald-50 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>{l.active ? 'Oui' : 'Masqué'}</button>
                    </td>
                    <td className="p-2.5 text-right"><div className="inline-flex gap-1">
                      <button aria-label={`Modifier ${l.quartier}`} onClick={() => setEditQ({ id: l.id, quartier: l.quartier, quartier_short_name: l.quartier_short_name || '', arrondissement: l.arrondissement?.toString() ?? '', lat: l.lat?.toString() ?? '', lng: l.lng?.toString() ?? '' })} className="p-1.5 rounded hover:bg-muted"><Pencil size={13} /></button>
                      <button aria-label={`Supprimer ${l.quartier}`} onClick={() => removeQuartier(l)} className="p-1.5 rounded hover:bg-red-50 text-red-600"><Trash2 size={13} /></button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <form onSubmit={addPoi} className="rounded-xl border border-border bg-card p-3 flex flex-wrap items-end gap-2">
            <label className="text-[11px] font-semibold space-y-1">Nom du lieu
              <input aria-label="Nom du nouveau lieu" value={np.name} onChange={e => setNp({ ...np, name: e.target.value })} placeholder="Marché de Zogona" className={`${input} block w-48`} />
            </label>
            <label className="text-[11px] font-semibold space-y-1">Catégorie
              <select aria-label="Catégorie du lieu" value={np.type} onChange={e => setNp({ ...np, type: e.target.value })} className={`${input} block w-44`}>
                {POI_TYPES.map(t => <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>)}
              </select>
            </label>
            <label className="text-[11px] font-semibold space-y-1">Quartier
              <select aria-label="Quartier du lieu" value={np.quartier} onChange={e => pickPoiQuartier(e.target.value)} className={`${input} block w-44`}>
                <option value="">Choisir…</option>
                {[...new Set(inCountry.filter(l => !city || l.city === city).map(l => l.quartier))].sort((a, b) => a.localeCompare(b)).map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="text-[11px] font-semibold space-y-1">Latitude
              <input aria-label="Latitude du lieu" inputMode="decimal" value={np.lat} onChange={e => setNp({ ...np, lat: e.target.value })} className={`${input} block w-28`} />
            </label>
            <label className="text-[11px] font-semibold space-y-1">Longitude
              <input aria-label="Longitude du lieu" inputMode="decimal" value={np.lng} onChange={e => setNp({ ...np, lng: e.target.value })} className={`${input} block w-28`} />
            </label>
            <button type="submit" disabled={run.isPending} className="h-9 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"><Plus size={14} /> Ajouter le lieu</button>
            <p className="basis-full text-[10px] text-muted-foreground">Un lieu officiel est proposé en priorité aux biens situés à environ 1 km. La position reprend celle du quartier ; ajustez-la pour le lieu exact.</p>
          </form>

          <div className="rounded-xl border border-border bg-card overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted"><tr>
                <th className="text-left p-2.5">Lieu</th><th className="text-left p-2.5">Catégorie</th><th className="text-left p-2.5">Quartier</th>
                <th className="text-left p-2.5">Position</th><th className="text-right p-2.5">Actions</th>
              </tr></thead>
              <tbody>
                {shownPois.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Aucun lieu officiel ici. Les propositions automatiques de la carte restent disponibles dans le formulaire.</td></tr>}
                {shownPois.map(p => editP?.id === p.id ? (
                  <tr key={p.id} className="border-t border-border bg-muted/40">
                    <td className="p-2"><input aria-label="Nom du lieu" value={editP.name} onChange={e => setEditP({ ...editP, name: e.target.value })} className={`${input} w-48`} /></td>
                    <td className="p-2"><select aria-label="Catégorie" value={editP.type} onChange={e => setEditP({ ...editP, type: e.target.value })} className={`${input} w-40`}>
                      {POI_TYPES.map(t => <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>)}
                    </select></td>
                    <td className="p-2 text-muted-foreground">{p.quartier}</td>
                    <td className="p-2"><div className="flex gap-1">
                      <input aria-label="Latitude" value={editP.lat} onChange={e => setEditP({ ...editP, lat: e.target.value })} className={`${input} w-24`} />
                      <input aria-label="Longitude" value={editP.lng} onChange={e => setEditP({ ...editP, lng: e.target.value })} className={`${input} w-24`} />
                    </div></td>
                    <td className="p-2 text-right"><div className="inline-flex gap-1">
                      <button aria-label="Enregistrer" disabled={run.isPending} onClick={savePoi} className="p-1.5 rounded bg-primary text-primary-foreground"><Check size={13} /></button>
                      <button aria-label="Annuler" onClick={() => setEditP(null)} className="p-1.5 rounded hover:bg-muted"><X size={13} /></button>
                    </div></td>
                  </tr>
                ) : (
                  <tr key={p.id} className="border-t border-border hover:bg-muted/40">
                    <td className="p-2.5 font-medium">{p.name}</td>
                    <td className="p-2.5 text-muted-foreground">{poiTypeLabel(p.type)}</td>
                    <td className="p-2.5 text-muted-foreground">{p.quartier}</td>
                    <td className="p-2.5 text-muted-foreground">{Number(p.latitude).toFixed(4)}, {Number(p.longitude).toFixed(4)}</td>
                    <td className="p-2.5 text-right"><div className="inline-flex gap-1">
                      <button aria-label={`Modifier ${p.name}`} onClick={() => setEditP({ id: p.id, name: p.name, type: formPoiType(p.type) ?? 'transport', lat: String(p.latitude), lng: String(p.longitude) })} className="p-1.5 rounded hover:bg-muted"><Pencil size={13} /></button>
                      <button aria-label={`Supprimer ${p.name}`} onClick={() => removePoi(p)} className="p-1.5 rounded hover:bg-red-50 text-red-600"><Trash2 size={13} /></button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
