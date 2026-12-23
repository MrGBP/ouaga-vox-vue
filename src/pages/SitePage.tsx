import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchPublishedPage } from '@/lib/siteContent';
import SiteLayout from '@/components/site/SiteLayout';
import RichText from '@/components/site/RichText';
import NotFound from './NotFound';

/** Page du pied de page rédigée dans l'admin ; un brouillon reste introuvable pour le public. */
export default function SitePage() {
  const { slug = '' } = useParams();
  const page = useQuery({ queryKey: ['site-page', slug], queryFn: () => fetchPublishedPage(slug), enabled: /^[a-z0-9-]{2,60}$/.test(slug) });
  if (page.isLoading) return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Chargement…</div>;
  if (page.isError) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
      La page n'a pas pu être chargée.
      <button onClick={() => page.refetch()} className="rounded-lg border border-border px-4 py-2 font-semibold text-foreground">Réessayer</button>
    </div>
  );
  if (!page.data) return <NotFound />;
  return (
    <SiteLayout title={page.data.title} description={page.data.title} path={`/page/${slug}`} updatedAt={page.data.updated_at}>
      <RichText content={page.data.content} />
    </SiteLayout>
  );
}
