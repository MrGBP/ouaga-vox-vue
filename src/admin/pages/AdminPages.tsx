import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Loader2, History, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import {
  listAllPages, savePage, listPageVersions, fetchSiteInfo, saveSiteInfo,
  FOOTER_GROUPS, SITE_INFO_FIELDS, type SitePage, type SiteInfo,
} from '@/lib/siteContent';
import RichText from '@/components/site/RichText';

const input = 'w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary';
const when = (d: string) => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function AdminPages() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = params.get('onglet') === 'infos' ? 'infos' : 'pages';
  const slug = params.get('page') ?? '';
  const go = (next: Record<string, string>) => setParams(next, { replace: true });

  const pages = useQuery({ queryKey: ['admin-site-pages'], queryFn: listAllPages });
  const current = pages.data?.find(p => p.slug === slug) ?? null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><FileText className="h-5 w-5" /> Pages du site</h1>
        <p className="text-sm text-muted-foreground">Une page n'apparaît dans le pied de page qu'une fois publiée.</p>
      </div>
      <div className="flex gap-2" role="tablist">
        {[{ k: 'pages', label: 'Pages' }, { k: 'infos', label: 'Mentions légales et coordonnées' }].map(t => (
          <button key={t.k} role="tab" aria-selected={tab === t.k} onClick={() => go(t.k === 'infos' ? { onglet: 'infos' } : {})}
            className={`h-9 rounded-lg px-4 text-sm font-semibold ${tab === t.k ? 'bg-primary text-primary-foreground' : 'bg-card border border-border text-foreground'}`}>{t.label}</button>
        ))}
      </div>

      {tab === 'infos' ? <InfoForm /> : (
        <>
          {pages.isLoading && <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p>}
          {pages.isError && <p className="text-sm text-destructive">Les pages n'ont pas pu être chargées. <button className="underline" onClick={() => pages.refetch()}>Réessayer</button></p>}
          {pages.data && !current && (
            <div className="grid gap-4 md:grid-cols-2">
              {FOOTER_GROUPS.map(g => (
                <section key={g.key} className="rounded-xl border border-border bg-card">
                  <h2 className="border-b border-border px-4 py-2.5 text-sm font-bold text-foreground">{g.title}</h2>
                  <ul className="divide-y divide-border">
                    {pages.data.filter(p => p.footer_group === g.key).map(p => (
                      <li key={p.slug}>
                        <button onClick={() => go({ page: p.slug })} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/50">
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-foreground">{p.title}</span>
                            <span className="block text-xs text-muted-foreground">Mise à jour le {when(p.updated_at)}{!p.content.trim() && ' · sans contenu'}</span>
                          </span>
                          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${p.status === 'published' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{p.status === 'published' ? 'Publiée' : 'Brouillon'}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
          {current && <PageEditor key={current.slug + current.updated_at} page={current} onBack={() => go({})} onSaved={() => qc.invalidateQueries({ queryKey: ['admin-site-pages'] })} />}
        </>
      )}
    </div>
  );
}

function PageEditor({ page, onBack, onSaved }: { page: SitePage; onBack: () => void; onSaved: () => void }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(page.title);
  const [content, setContent] = useState(page.content);
  const versions = useQuery({ queryKey: ['site-page-versions', page.slug, page.updated_at], queryFn: () => listPageVersions(page.slug) });
  const save = useMutation({
    mutationFn: (status: SitePage['status']) => savePage(page.slug, { title: title.trim(), content, status }),
    onSuccess: (_d, status) => {
      toast.success(status === 'published' ? 'Page publiée' : 'Brouillon enregistré');
      onSaved(); void qc.invalidateQueries({ queryKey: ['site-pages-published'] }); void qc.invalidateQueries({ queryKey: ['site-page', page.slug] });
    },
    onError: (e: any) => toast.error(e?.message ?? 'Enregistrement impossible. Réessayez.'),
  });
  const canPublish = title.trim().length > 0 && content.trim().length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onBack} className="text-sm font-semibold text-primary underline">← Toutes les pages</button>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${page.status === 'published' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{page.status === 'published' ? 'Publiée' : 'Brouillon'}</span>
        <span className="text-xs text-muted-foreground">Mise à jour le {when(page.updated_at)}</span>
        {page.status === 'published' && <a href={`/page/${page.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline">Voir la page <ExternalLink className="h-3 w-3" /></a>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div>
            <label htmlFor="page-title" className="block text-xs font-semibold text-foreground">Titre</label>
            <input id="page-title" className={`${input} mt-1`} value={title} maxLength={120} onChange={e => setTitle(e.target.value)} />
          </div>
          <div>
            <label htmlFor="page-content" className="block text-xs font-semibold text-foreground">Contenu</label>
            <textarea id="page-content" className={`${input} mt-1 min-h-[320px] font-mono text-[13px]`} value={content} maxLength={60000} onChange={e => setContent(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">Mise en forme : « ## Titre de section », « - élément de liste », **gras**. Laissez une ligne vide entre deux paragraphes.</p>
          <div className="flex flex-wrap gap-2">
            <button disabled={save.isPending || !title.trim()} onClick={() => save.mutate('draft')} className="h-10 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground disabled:opacity-50">{page.status === 'published' ? 'Repasser en brouillon' : 'Enregistrer le brouillon'}</button>
            <button disabled={save.isPending || !canPublish} onClick={() => save.mutate('published')} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">{page.status === 'published' ? 'Enregistrer et garder publiée' : 'Publier'}</button>
          </div>
          {!canPublish && <p className="text-xs text-muted-foreground">Une page sans contenu ne peut pas être publiée.</p>}
        </div>
        <div className="space-y-4">
          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">Aperçu</h2>
            <h3 className="mb-3 text-xl font-bold text-foreground break-words">{title || '—'}</h3>
            {content.trim() ? <RichText content={content} /> : <p className="text-sm text-muted-foreground italic">Aucun contenu pour l'instant.</p>}
          </section>
          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground"><History className="h-3.5 w-3.5" /> Historique des versions</h2>
            {versions.data?.length ? (
              <ul className="divide-y divide-border text-sm">
                {versions.data.map(v => (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0"><span className="block truncate text-foreground">{v.title}</span><span className="text-xs text-muted-foreground">{when(v.saved_at)} · {v.status === 'published' ? 'publiée' : 'brouillon'} · {v.content.length} caractères</span></span>
                    <button onClick={() => { setTitle(v.title); setContent(v.content); toast.info('Version chargée dans l’éditeur. Enregistrez pour la rétablir.'); }} className="shrink-0 text-xs font-semibold text-primary underline">Reprendre</button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">{versions.isLoading ? 'Chargement…' : 'Aucune version précédente.'}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

function InfoForm() {
  const qc = useQueryClient();
  const info = useQuery({ queryKey: ['site-info'], queryFn: fetchSiteInfo });
  const [form, setForm] = useState<SiteInfo | null>(null);
  useEffect(() => { if (info.data) setForm(info.data); }, [info.data]);
  const save = useMutation({
    mutationFn: saveSiteInfo,
    onSuccess: () => { toast.success('Informations enregistrées'); void qc.invalidateQueries({ queryKey: ['site-info'] }); },
    onError: (e: any) => toast.error(e?.message ?? 'Enregistrement impossible. Réessayez.'),
  });
  if (info.isError) return <p className="text-sm text-destructive">Chargement impossible. <button className="underline" onClick={() => info.refetch()}>Réessayer</button></p>;
  if (!form) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  return (
    <form onSubmit={e => { e.preventDefault(); save.mutate(form); }} className="space-y-5">
      {[{ k: 'legal', title: 'Mentions légales' }, { k: 'contact', title: 'Coordonnées et réseaux sociaux' }].map(section => (
        <section key={section.k} className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-bold text-foreground">{section.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {SITE_INFO_FIELDS.filter(f => f.group === section.k).map(f => (
              <label key={f.key} className="block text-xs font-semibold text-foreground">{f.label}
                <input className={`${input} mt-1`} value={form[f.key]} maxLength={300} onChange={e => setForm({ ...form, [f.key]: e.target.value })} />
              </label>
            ))}
          </div>
          {section.k === 'legal' && <p className="mt-3 text-xs text-muted-foreground">Un champ laissé vide n'est pas affiché sur la page « Mentions légales ».</p>}
        </section>
      ))}
      <button type="submit" disabled={save.isPending} className="h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{save.isPending ? 'Enregistrement…' : 'Enregistrer'}</button>
    </form>
  );
}
