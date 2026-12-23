import { useCardText } from '@/hooks/useCardText';
import { nightlyPrice } from '@/lib/pricing';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import PropertyTypeIcon from '@/components/PropertyTypeIcon';
import ImmersiveListingCard from '@/components/listing/ImmersiveListingCard';
import ListingMap, { pointOf } from '@/components/listing/ListingMap';
import { useFavorites } from '@/hooks/useFavorites';
import { useNearbyPOI } from '@/hooks/useNearbyPOI';
import { fetchMergedProperties } from '@/lib/propertiesService';
import { getTypeLabel, isTypeFurnished, type Property } from '@/lib/mockData';
import { cardHighlights } from '@/lib/cardHighlights';

/** Dedicated desktop exploration; results filters and phone navigation stay untouched. */
export default function PropertyMapPage({ propertyId }: { propertyId: string }) {
  const cardText = useCardText();
  const navigate = useNavigate();
  const location = useLocation();
  const [catalog, setCatalog] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const { ids, toggle } = useFavorites();
  const favorites = useMemo(() => new Set(ids), [ids]);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    void fetchMergedProperties().then(items => {
      if (alive) { setCatalog(items); setLoading(false); }
    }).catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [propertyId]);

  const property = catalog.find(p => p.id === propertyId && p.status !== 'rented');
  const point = property ? pointOf(property, false) : null;
  const curatedId = property && /^[0-9a-f-]{36}$/i.test(property.id) ? property.id : undefined;
  const { pois, loading: poiLoading } = useNearbyPOI(curatedId, point?.c[0] ?? null, point?.c[1] ?? null, 1500, !!point);
  // Ignore synthetic fallback POIs; show only curated or live OpenStreetMap places.
  const nearby = useMemo(() => pois.filter(p => /^(sb_|op_)/.test(p.id) && Number.isFinite(p.latitude) && Number.isFinite(p.longitude)).slice(0, 4), [pois]);
  const mapped = useMemo(() => property ? [property] : [], [property]);
  const similar = useMemo(() => {
    if (!property) return [];
    const sameCity = (p: Property) => p.city && property.city ? p.city === property.city : p.quartier === property.quartier;
    const score = (p: Property) => (p.quartier === property.quartier ? 4 : 0) + (p.type === property.type ? 2 : 0) + (sameCity(p) ? 1 : 0);
    return catalog.filter(p => p.id !== property.id && p.status !== 'rented' && p.available !== false && (isTypeFurnished(p.type) || p.furnished) && sameCity(p))
      .sort((a, b) => score(b) - score(a) || Math.abs(nightlyPrice(a) - nightlyPrice(property)) - Math.abs(nightlyPrice(b) - nightlyPrice(property))).slice(0, 3);
  }, [catalog, property]);
  const back = useCallback(() => {
    if (location.state?.fromProperty === propertyId && window.history.state?.idx > 0) navigate(-1);
    else navigate(`/property/${encodeURIComponent(propertyId)}`, { replace: true });
  }, [location.state, propertyId, navigate]);
  const open = useCallback((id: string) => {
    if (id === propertyId) back();
    else navigate(`/property/${encodeURIComponent(id)}`);
  }, [propertyId, back, navigate]);
  const noHover = useCallback((_id: string | null) => {}, []);

  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-background">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
        <Button variant="ghost" onClick={back} className="shrink-0 gap-1 text-primary"><ArrowLeft className="h-4 w-4" /> Retour à la fiche</Button>
        <h1 className="min-w-0 truncate text-sm font-semibold text-foreground">{property?.title || 'Localisation du bien'}</h1>
      </header>
      {loading ? <div className="grid flex-1 grid-cols-[340px_1fr] gap-5 p-4"><Skeleton className="h-72" /><Skeleton className="h-full" /></div> : !property ? (
        <div className="flex flex-1 items-center justify-center"><p className="text-muted-foreground">Ce bien n’est plus disponible.</p></div>
      ) : (
        <main className="grid min-h-0 flex-1 grid-cols-[minmax(280px,340px)_minmax(0,1fr)] gap-5 p-4">
          <section className="min-w-0 overflow-y-auto pr-1" aria-label="Bien sélectionné et biens similaires">
            <ImmersiveListingCard property={property} active favorite={favorites.has(property.id)} onOpen={open} onToggleFavorite={toggle} subtleCta fullTitle />
            <div className="py-4">
              <h2 className="text-sm font-semibold text-primary">À proximité</h2>
              {point?.approx && <p className="mt-1 text-xs text-muted-foreground">Position approximative dans le quartier.</p>}
              {poiLoading ? <p className="mt-2 text-xs text-muted-foreground">Recherche des lieux proches…</p> : nearby.length ? <ul className="mt-2 space-y-2">{nearby.map(p => <li key={p.id} className="flex items-start gap-2 text-xs"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" /><span className="min-w-0 flex-1 text-foreground">{p.name}</span><span className="shrink-0 text-muted-foreground">{p.distance_m} m</span></li>)}</ul> : <p className="mt-2 text-xs text-muted-foreground">{point ? 'Aucun lieu proche renseigné pour le moment.' : 'Localisation non renseignée.'}</p>}
            </div>
            {similar.length > 0 && <section className="border-t border-border pt-4" aria-label="Biens similaires">
              <h2 className="mb-3 text-sm font-semibold text-primary">Biens similaires</h2>
              <div className="space-y-3">{similar.map(p => <Button key={p.id} variant="ghost" onClick={() => open(p.id)} className="h-auto w-full justify-start gap-3 whitespace-normal rounded-lg px-0 py-1 text-left">
                <img src={p.images?.[0] || '/placeholder-property.svg'} alt="" className="h-20 w-24 shrink-0 rounded-lg object-cover" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="line-clamp-2 text-xs font-semibold text-foreground"><PropertyTypeIcon type={p.type} size={14} className="mr-1" />{cardText.title(p)}</span>
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" />{cardText.place(p)}</span>
                  <span className="text-[11px] text-muted-foreground">{new Intl.NumberFormat('fr-FR').format(nightlyPrice(p))} {p.currency || 'FCFA'} /nuit</span>
                </span>
              </Button>)}</div>
            </section>}
          </section>
          <aside className="relative min-h-0 overflow-hidden rounded-lg border border-border" aria-label="Carte du bien sélectionné">
            <ListingMap properties={mapped} activeId={property.id} favorites={favorites} onHover={noHover} onOpen={open} onToggleFavorite={toggle} nearbyPois={nearby} showPreview={false} />
            {!point && <div className="absolute bottom-4 left-4 right-4 rounded-lg bg-card/95 px-3 py-2 text-sm text-muted-foreground">La position de ce bien n’est pas encore renseignée.</div>}
          </aside>
        </main>
      )}
    </div>
  );
}