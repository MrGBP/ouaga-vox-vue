import { listingTitle, listingPlace, listingShortName, listingShareUrl } from '@/lib/listingTitle';
import { storedPriceUnit, nightlyPrice } from '@/lib/pricing';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ChevronLeft, Heart, Share2, MapPin, Bed, Bath, Maximize, ShieldCheck, Star } from 'lucide-react';
import { mockProperties, mockPois, getTypeLabel } from '@/lib/mockData';
import { supabase } from '@/integrations/supabase/client';
import PropertyDetailPanel from '@/components/PropertyDetailPanel';
import PropertyHeroMosaic from '@/components/PropertyHeroMosaic';
import StickyReservationCard from '@/components/StickyReservationCard';
import { addToRecentlyViewed } from '@/components/RecentlyViewed';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useIsMobile } from '@/hooks/use-mobile';
import { useFavorites } from '@/hooks/useFavorites';
import { recordPropertyView } from '@/lib/propertyActivity';

// Reuse the row→Property mapper logic (kept minimal & local to avoid circular deps)
const FEATURE_KEYS = [
  'has_ac','has_guardian','has_generator','has_garden','has_water','has_internet',
  'has_kitchen','has_fridge','has_stove','has_tv','has_terrace','has_pool',
  'has_parking_int','has_parking_ext','has_fence','has_auto_gate','has_cameras',
  'has_paved_road','has_pmr','has_water_tower','is_new_build','is_renovated','pets_allowed',
] as const;

function rowToProperty(row: any): any {
  const features = row.features ?? {};
  return {
    id: row.id,
    ref_code: row.ref_code ?? undefined,
    parent_id: row.parent_id ?? null,
    rental_mode: row.rental_mode ?? 'entire',
    home_type: features.__home_type ?? undefined,
    home_bedrooms: features.__home_bedrooms ?? undefined,
    price_unit: storedPriceUnit(row),
    title: row.title,
    description: row.description ?? '',
    type: row.type,
    price: Number(row.price),
    quartier: row.quartier,
    address: row.address,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    bedrooms: row.bedrooms ?? undefined,
    bathrooms: row.bathrooms ?? undefined,
    surface_area: row.surface_area ?? undefined,
    comfort_rating: row.comfort_rating ?? undefined,
    security_rating: row.security_rating ?? undefined,
    accessibility_rating: row.accessibility_rating ?? undefined,
    images: row.images ?? [],
    available: row.available ?? true,
    virtual_tour_url: row.virtual_tour_url ?? undefined,
    video_url: row.video_url ?? undefined,
    has_video: !!row.video_url,
    year_built: row.year_built ?? undefined,
    furnished: row.furnished ?? false,
    status: row.status ?? 'available',
    agent_name: row.agent_name ?? undefined,
    agent_phone: row.agent_phone ?? undefined,
    whatsapp_phone: row.whatsapp_phone ?? undefined,
    agent_photo: row.agent_photo ?? undefined,
    created_at: row.created_at,
    country_code: row.country_code ?? undefined,
    country: row.country_code ?? undefined,
    city: row.city ?? undefined,
    features,
    ...Object.fromEntries(FEATURE_KEYS.map(k => [k, !!features[k]])),
  };
}

const PropertyPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const mainRef = useRef<HTMLElement | null>(null);

  const pois = mockPois as any[];

  // 1) Cache local (mocks)
  const fromCache = useMemo(
    () => (mockProperties as any[]).find(p => p.id === id) || null,
    [id]
  );

  const [remote, setRemote] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(!fromCache);
  const [notFound, setNotFound] = useState(false);

  // 2) Fallback Supabase si non trouvé dans les mocks
  useEffect(() => {
    let alive = true;
    if (!id) { setNotFound(true); setLoading(false); return; }
    if (fromCache) { setLoading(false); return; }

    setLoading(true);
    (async () => {
      try {
        const { data, error } = await supabase
          .from('properties')
          .select('*')
          .eq('id', id)
          .eq('admin_status', 'published')
          .eq('listed', true)
          .neq('status', 'rented')
          .maybeSingle();
        if (!alive) return;
        if (error || !data) { setNotFound(true); }
        else { setRemote(rowToProperty(data)); }
      } catch {
        if (alive) setNotFound(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [id, fromCache]);

  const property = fromCache ?? (remote?.id === id ? remote : null);

  useEffect(() => {
    if (isMobile || !property) return;
    const saved = sessionStorage.getItem(`sapsap_detail_map_scroll:${property.id}`);
    if (saved !== null) {
      sessionStorage.removeItem(`sapsap_detail_map_scroll:${property.id}`);
      requestAnimationFrame(() => { if (mainRef.current) mainRef.current.scrollTop = Number(saved) || 0; });
    }
  }, [isMobile, property]);

  const { isFavorite, toggle: toggleFavorite } = useFavorites();

  useEffect(() => {
    if (!property) return;
    addToRecentlyViewed(property);
    void recordPropertyView(property.id);
  }, [property]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);


  const handleBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };

  const goToMapWithFocus = (pid: string) => {
    if (!isMobile) {
      sessionStorage.setItem(`sapsap_detail_map_scroll:${pid}`, String(mainRef.current?.scrollTop || 0));
      navigate(`/resultats?propertyMap=${encodeURIComponent(pid)}`, { state: { fromProperty: pid } });
      return;
    }
    // Pose les flags AVANT la navigation pour que MobileApp les lise à son
    // useEffect de montage (sinon ils sont posés trop tard par Index.tsx et
    // l'utilisateur voit brièvement l'accueil avant la carte).
    try {
      sessionStorage.setItem('sapsap_force_tab', 'map');
      sessionStorage.setItem('sapsap_focus_from_property', pid);
    } catch { /* noop */ }
    navigate(`/?property=${encodeURIComponent(pid)}&exploreMap=1`);
  };

  const handleShare = async () => {
    if (!property) return;
    const url = listingShareUrl(property as any, window.location.origin);
    const text = `${listingTitle(property)} — ${listingPlace(property as any)}`;
    if (navigator.share) {
      try { await navigator.share({ title: listingTitle(property), text, url }); return; } catch {}
    }
    try { await navigator.clipboard.writeText(url); toast({ title: '🔗 Lien copié' }); } catch {}
  };

  // ── Loading skeleton (jamais d'écran "introuvable" tant qu'on charge) ──
  if (loading && !property) {
    return (
      <div className="fixed inset-0 z-[200] bg-background flex flex-col">
        <header className="shrink-0 flex items-center px-3 border-b border-border bg-card/95"
          style={{ paddingTop: 'env(safe-area-inset-top)', height: 'calc(52px + env(safe-area-inset-top))' }}>
          <button onClick={handleBack} className="inline-flex items-center gap-1 h-10 pl-2 pr-3 rounded-full">
            <ChevronLeft className="h-5 w-5" />
            <span className="text-sm font-medium">Retour</span>
          </button>
        </header>
        <main className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          <Skeleton className="w-full aspect-[4/3] rounded-2xl" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" />
          </div>
          <Skeleton className="h-24 w-full" />
        </main>
      </div>
    );
  }

  // ── Vraiment introuvable (après fetch terminé) ──
  if (!property || notFound) {
    return (
      <div className="fixed inset-0 bg-background flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm text-muted-foreground mb-4">Bien introuvable.</p>
        <button onClick={() => navigate('/')} className="h-11 px-5 rounded-full bg-primary text-primary-foreground text-sm font-semibold">
          Retour à l'accueil
        </button>
      </div>
    );
  }

  const isFav = isFavorite(property.id);

  // Similaires : on combine mocks + remote courant
  const pool = (mockProperties as any[]);
  const similar = pool
    .filter(p => p.id !== property.id && (p.quartier === property.quartier || p.type === property.type))
    .filter(p => p.status !== 'rented' && p.available !== false)
    .slice(0, 6);

  // ── SEO / Open Graph dynamiques par bien ──
  const canonicalUrl = `https://sapsaphouse.com/bien/${property.id}`;
  const ogImage = (property.images && property.images[0])
    || 'https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/10261af2-3c8c-444e-b63b-bc7bf1db04b6/id-preview-1dd43985--2e44563b-3bfb-4360-8050-50bec092d760.lovable.app-1773369724341.png';
  const priceText = property.price ? new Intl.NumberFormat('fr-FR').format(nightlyPrice(property)) : '';
  const ogTitle = `${property.title} · SapSapHouse`;
  const ogDescription = [
    property.quartier,
    property.bedrooms ? `${property.bedrooms} chambre(s)` : null,
    priceText ? `${priceText} FCFA / nuit` : null,
  ].filter(Boolean).join(' · ').slice(0, 200);

  return (
    <div className="fixed inset-0 z-[200] bg-background flex flex-col">
      <Helmet>
        <title>{ogTitle}</title>
        <meta name="description" content={ogDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content={ogTitle} />
        <meta property="og:description" content={ogDescription} />
        <meta property="og:image" content={ogImage} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={ogTitle} />
        <meta name="twitter:description" content={ogDescription} />
        <meta name="twitter:image" content={ogImage} />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Accommodation',
          name: property.title,
          description: ogDescription,
          image: ogImage,
          url: canonicalUrl,
          address: { '@type': 'PostalAddress', addressLocality: property.quartier, addressCountry: property.country || 'BF' },
          numberOfRooms: property.bedrooms ?? undefined,
          floorSize: property.surface_area ? { '@type': 'QuantitativeValue', value: property.surface_area, unitCode: 'MTK' } : undefined,
        })}</script>
      </Helmet>
      <header
        className={isMobile ? "absolute top-0 inset-x-0 z-20 flex items-center justify-between px-3 pointer-events-none [&>*]:pointer-events-auto" : "shrink-0 flex items-center justify-between px-3 border-b border-border bg-card/95 backdrop-blur-md"}
        style={{ paddingTop: isMobile ? 'calc(env(safe-area-inset-top) + 8px)' : 'env(safe-area-inset-top)', height: isMobile ? undefined : 'calc(52px + env(safe-area-inset-top))' }}
      >
        <button
          onClick={handleBack}
          className={`inline-flex items-center gap-1 h-10 rounded-full text-foreground active:scale-[0.97] transition-transform ${isMobile ? 'w-10 justify-center bg-card/80 backdrop-blur-md shadow' : 'pl-2 pr-3'}`}
          aria-label="Retour"
        >
          <ChevronLeft className="h-5 w-5" />
          {!isMobile && <span className="text-sm font-medium">Retour</span>}
        </button>
        <div className="flex items-center gap-1">
          <button
            onClick={() => toggleFavorite(property.id)}
            className={`w-10 h-10 rounded-full flex items-center justify-center active:scale-[0.95] transition-all ${isFav ? 'bg-secondary text-secondary-foreground' : isMobile ? 'bg-card/80 backdrop-blur-md shadow text-foreground' : 'bg-muted text-muted-foreground'}`}
            aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          >
            <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
          </button>
          <button
            onClick={handleShare}
            className={`w-10 h-10 rounded-full ${isMobile ? 'bg-card/80 backdrop-blur-md shadow text-foreground' : 'bg-muted text-muted-foreground'} flex items-center justify-center active:scale-[0.95] transition-all`}
            aria-label="Partager"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto bg-background">
        {isMobile ? (
          <PropertyDetailPanel
            property={property as any}
            onClose={handleBack}
            pois={pois as any}
            isFavorite={isFav}
            onToggleFavorite={toggleFavorite}
            similarProperties={similar as any}
            onSelectProperty={(pid) => navigate(`/property/${pid}`)}
            onExploreOnMap={(pid) => goToMapWithFocus(pid)}
            isMobileOverride={true}
            fullPage
          />
        ) : (
          <div className="container mx-auto px-4 lg:px-8 py-6 max-w-7xl">
            {/* Hero mosaic */}
            <PropertyHeroMosaic
              images={property.images || []}
              title={property.title}
              videoUrl={property.video_url}
            />

            {/* Titre + badges */}
            <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs font-semibold px-2.5 py-1 rounded-full">
                    {getTypeLabel(property.type)}
                  </span>
                  <span className="inline-flex items-center gap-1 bg-accent/10 text-accent text-xs font-semibold px-2.5 py-1 rounded-full">
                    <ShieldCheck className="h-3 w-3" /> Vérifié
                  </span>
                  {property.comfort_rating && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                      <Star className="h-3.5 w-3.5 fill-secondary text-secondary" />
                      {Number(property.comfort_rating).toFixed(1)}/5
                    </span>
                  )}
                </div>
                <h1 className="font-display text-3xl lg:text-4xl font-bold text-foreground tracking-tight">
                  {listingTitle(property)}
                </h1>
                {listingShortName(property) && <p className="mt-1 text-lg text-muted-foreground break-words">« {listingShortName(property)} »</p>}
                <p className="mt-2 text-muted-foreground flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {listingPlace(property as any)}
                  {property.address && property.address.trim().toLowerCase() !== (property.quartier || '').trim().toLowerCase() && <span className="text-sm">· {property.address}</span>}
                </p>
              </div>
            </div>

            {/* Stats rapides */}
            <div className="mt-5 flex flex-wrap gap-3">
              {property.bedrooms != null && (
                <div className="inline-flex items-center gap-2 bg-muted/50 border border-border rounded-xl px-4 py-2.5">
                  <Bed className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold text-foreground">{property.bedrooms}</span>
                  <span className="text-xs text-muted-foreground">chambre{property.bedrooms > 1 ? 's' : ''}</span>
                </div>
              )}
              {property.bathrooms != null && (
                <div className="inline-flex items-center gap-2 bg-muted/50 border border-border rounded-xl px-4 py-2.5">
                  <Bath className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold text-foreground">{property.bathrooms}</span>
                  <span className="text-xs text-muted-foreground">sdb</span>
                </div>
              )}
              {property.surface_area != null && (
                <div className="inline-flex items-center gap-2 bg-muted/50 border border-border rounded-xl px-4 py-2.5">
                  <Maximize className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold text-foreground">{property.surface_area}</span>
                  <span className="text-xs text-muted-foreground">m²</span>
                </div>
              )}
            </div>

            {/* 2-col layout : contenu + sticky sidebar */}
            <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
              <div className="min-w-0">
                <PropertyDetailPanel
                  property={property as any}
                  onClose={handleBack}
                  pois={pois as any}
                  isFavorite={isFav}
                  onToggleFavorite={toggleFavorite}
                  similarProperties={similar as any}
                  onSelectProperty={(pid) => navigate(`/property/${pid}`)}
                  onExploreOnMap={(pid) => goToMapWithFocus(pid)}
                  isMobileOverride={false}
                  hideHero
                />
              </div>
              <div className="hidden lg:block">
                <StickyReservationCard property={property} />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default PropertyPage;
