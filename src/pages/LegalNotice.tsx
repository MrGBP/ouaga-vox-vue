import { useSiteInfo, SITE_INFO_FIELDS } from '@/lib/siteContent';
import SiteLayout from '@/components/site/SiteLayout';

/** Mentions légales : uniquement les champs renseignés par l'administrateur. */
export default function LegalNotice() {
  const { data: info, isLoading, isError, refetch } = useSiteInfo();
  const rows = info ? SITE_INFO_FIELDS.filter(f => !['whatsapp', 'facebook', 'instagram', 'tiktok'].includes(f.key) && info[f.key]?.trim()) : [];
  return (
    <SiteLayout title="Mentions légales" description="Informations légales sur l'éditeur du site SapSapHouse." path="/mentions-legales">
      {isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}
      {isError && <p className="text-sm text-muted-foreground">Les informations n'ont pas pu être chargées. <button onClick={() => refetch()} className="font-semibold text-primary underline">Réessayer</button></p>}
      {info && (
        <dl className="divide-y divide-border rounded-xl border border-border bg-card">
          {rows.map(f => (
            <div key={f.key} className="grid gap-1 p-4 sm:grid-cols-[220px_1fr]">
              <dt className="text-sm text-muted-foreground">{f.label}</dt>
              <dd className="text-sm font-semibold text-foreground break-words">{info[f.key]}</dd>
            </div>
          ))}
        </dl>
      )}
    </SiteLayout>
  );
}
