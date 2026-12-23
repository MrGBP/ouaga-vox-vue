import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import Footer from '@/components/Footer';
import PageSeo from '@/components/PageSeo';

/** Gabarit commun des pages d'information (contact, pages légales, pages du pied de page). */
export default function SiteLayout({ title, description, path, updatedAt, children }: {
  title: string; description: string; path: string; updatedAt?: string; children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PageSeo title={`${title} · SapSapHouse`} description={description} path={path} />
      <main className="flex-1 container max-w-3xl mx-auto px-4 py-8 sm:py-12">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ChevronLeft className="h-4 w-4" /> Retour à l'accueil
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground break-words">{title}</h1>
        {updatedAt && <p className="mt-1 text-xs text-muted-foreground">Mise à jour le {new Date(updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
        <div className="mt-6">{children}</div>
      </main>
      <Footer />
    </div>
  );
}
