import PageSeo from '@/components/PageSeo';
import PropertyTypeIcon from '@/components/PropertyTypeIcon';
import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Map as MapIcon, List as ListIcon, SlidersHorizontal, Sparkles, X, Search, ChevronDown } from 'lucide-react';
import { type Property, PROPERTY_TYPES, getTypeLabel, isTypeFurnished } from '@/lib/mockData';
import ListingMap from '@/components/listing/ListingMap';
import ImmersiveListingCard from '@/components/listing/ImmersiveListingCard';
import { fetchMergedProperties } from '@/lib/propertiesService';
import { useGeoCity } from '@/hooks/useGeoCity';
import { useIsMobile } from '@/hooks/use-mobile';
import MobileDiscoveryCard from '@/components/listing/MobileDiscoveryCard';
import { Button } from '@/components/ui/button';
import MobileDraggableDrawer from '@/components/MobileDraggableDrawer';
import AIDescribeSheet from '@/components/AIDescribeSheet';
import { useFavorites } from '@/hooks/useFavorites';
import FilterBar, { type FilterState, DEFAULT_FILTERS } from '@/components/FilterBar';
import MobileBottomNav from '@/components/MobileBottomNav';
import Header from '@/components/Header';
import { filterProperties } from '@/lib/filterProperties';
import { computeFilterOptions } from '@/lib/filterOptions';
import { prioritizeCity, mapOverviewProperties } from '@/lib/cityDiscovery';
import StayDatesPicker, { shortStayDate } from '@/components/listing/StayDatesPicker';
import { availablePropertyIds } from '@/lib/reservationsPublicService';
import { subscribeCalendarChanges } from '@/lib/calendarLive';
import PropertyMapPage from '@/pages/PropertyMap';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FAV_KEY = 'sapsap_favorites';
const FILTERS_KEY = 'sapsap_filters_v1';

const ResultatsPage = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  const appliedQuery = searchParams.get('q') || '';
  const stayIn = searchParams.get('arrivee') || '';
  const stayOut = searchParams.get('depart') || '';
  const datesActive = !!stayIn && !!stayOut && stayOut > stayIn;
  const [freeIds, setFreeIds] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (!datesActive) { setFreeIds(null); return; }
    let alive = true;
    const refresh = () => { void availablePropertyIds(stayIn, stayOut).then(ids => { if (alive) setFreeIds(ids ?? new Set()); }); };
    refresh();
    const unsubscribe = subscribeCalendarChanges(null, refresh);
    return () => { alive = false; unsubscribe(); };
  }, [datesActive, stayIn, stayOut]);
  const applyDates = useCallback((a: string, b: string) => {
    const next = new URLSearchParams(searchParams);
    if (a && b) { next.set('arrivee', a); next.set('depart', b); } else { next.delete('arrivee'); next.delete('depart'); }
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const loadFilters = (): FilterState => {
    try {
      const raw = localStorage.getItem(FILTERS_KEY);
      if (raw) return { ...DEFAULT_FILTERS, ...JSON.parse(raw) };
    } catch { /* noop */ }
    return DEFAULT_FILTERS;
  };
  const [filters, setFilters] = useState<FilterState>(loadFilters);
  const compactDesktopCriteria = datesActive || JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  useEffect(() => {
    const sync = () => setFilters(current => {
      const saved = loadFilters();
      return JSON.stringify(current) === JSON.stringify(saved) ? current : saved;
    });
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  const { ids: favoriteIds, toggle: toggleFavorite } = useFavorites();
  const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const [allProps, setAllProps] = useState<Property[]>([]);
  const { activeCity } = useGeoCity();
  useEffect(() => {
    let alive = true;
    fetchMergedProperties(activeCity?.country).then(p => { if (alive) setAllProps(p as any); }).catch(() => {});
    return () => { alive = false; };
  }, [activeCity?.country]);

  const baseResults = useMemo(
    () => filterProperties(allProps, appliedQuery, filters, false, favorites, activeCity?.name),
    [allProps, appliedQuery, filters, favorites, activeCity?.name]
  );
  // Dates choisies : uniquement les logements libres sur toute la période (vérifié par le serveur)
  const results = useMemo(
    () => (datesActive && freeIds ? baseResults.filter(p => UUID_RE.test(p.id) && freeIds.has(p.id)) : baseResults),
    [baseResults, datesActive, freeIds]
  );

  const filterOpts = useMemo(() => computeFilterOptions(allProps as any), [allProps]);

  // Desktop/tablette : focus meublés + biens phares si aucun filtre
  const hasUserFilter = !!appliedQuery || datesActive || JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  const desktopResults = useMemo(() => {
    const furnishedOnly = results.filter(p => (isTypeFurnished(p.type) || !!p.furnished) && p.status !== 'rented');
    if (hasUserFilter) return furnishedOnly;
    const score = (p: Property) => ((p.comfort_rating || 0) + (p.security_rating || 0) + (p.accessibility_rating || 0));
    return prioritizeCity([...furnishedOnly].sort((a, b) => score(b) - score(a)), activeCity.name);
  }, [results, hasUserFilter, activeCity.name]);

  // Desktop : recherche de zone sur la carte (quartier ou ville) — liste et carte partagent le même jeu
  const [mapZone, setMapZone] = useState('');
  const norm = (v: string) => (v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const zoneResults = useMemo(() => {
    const q = norm(mapZone);
    if (!q) return desktopResults;
    return desktopResults.filter(p => [p.quartier, p.address, (p as any).city, (p as any).ville].some(v => norm(String(v || '')).includes(q)));
  }, [desktopResults, mapZone]);
  const mapOverview = useMemo(
    () => mapOverviewProperties(zoneResults, activeCity.name, hasUserFilter || !!mapZone.trim()),
    [zoneResults, activeCity.name, hasUserFilter, mapZone]
  );
  const zoneEntries = useMemo(() => {
    const names = new Set<string>();
    desktopResults.forEach(p => {
      [p.quartier, (p as any).city].filter(Boolean).forEach((v: string) => names.add(v));
    });
    return Array.from(names)
      .map(name => ({ name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [desktopResults]);
  const zoneMatches = useMemo(() => {
    const q = norm(mapZone);
    return q ? zoneEntries.filter(z => norm(z.name).includes(q)) : zoneEntries;
  }, [zoneEntries, mapZone]);
  const [zoneOpen, setZoneOpen] = useState(false);
  const zoneBoxRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!zoneOpen) return;
    const onDown = (e: MouseEvent) => {
      if (zoneBoxRef.current && !zoneBoxRef.current.contains(e.target as Node)) setZoneOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoneOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [zoneOpen]);
  const subHeaderRef = useRef<HTMLDivElement | null>(null);
  const [subHeaderH, setSubHeaderH] = useState(48);
  useEffect(() => {
    const el = subHeaderRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setSubHeaderH(el.offsetHeight));
    ro.observe(el); return () => ro.disconnect();
  }, [isMobile]);

  // Sync bidirectionnel carte ⇄ liste (Nielsen : visibility of system status)
  const [focusedId, setFocusedId] = useState<string | null>(() => searchParams.get('focus'));
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [listHoverId, setListHoverId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hoverExitTimer = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const keepMapFocus = useCallback(() => {
    if (hoverExitTimer.current !== null) window.clearTimeout(hoverExitTimer.current);
    hoverExitTimer.current = null;
  }, []);
  const releaseMapFocus = useCallback(() => {
    keepMapFocus();
    hoverExitTimer.current = window.setTimeout(() => {
      setHoveredId(null);
      setListHoverId(null);
      setFocusedId(null);
      hoverExitTimer.current = null;
    }, 500);
  }, [keepMapFocus]);
  const handleCardHover = useCallback((id: string | null) => {
    if (!id) { releaseMapFocus(); return; }
    keepMapFocus();
    setHoveredId(id);
    setListHoverId(id);
    setFocusedId(null);
  }, [keepMapFocus, releaseMapFocus]);
  useEffect(() => keepMapFocus, [keepMapFocus]);
  useEffect(() => {
    if (isMobile || !zoneResults.length) return;
    if (listHoverId && !zoneResults.some(p => p.id === listHoverId)) setListHoverId(null);
    if (focusedId && !zoneResults.some(p => p.id === focusedId)) setFocusedId(null);
    if (hoveredId && !zoneResults.some(p => p.id === hoveredId)) setHoveredId(null);
  }, [isMobile, zoneResults, listHoverId, focusedId, hoveredId]);
  const handleMapHover = useCallback((id: string | null) => {
    setHoveredId(id);
    if (id) cardRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  const handleMapClick = useCallback((id: string) => {
    setFocusedId(id);
    // Scroll to card
    const el = cardRefs.current[id];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const handleViewDetails = useCallback((p: { id: string }) => {
    navigate(`/property/${encodeURIComponent(p.id)}`);
  }, [navigate]);

  const handleFocusOnMap = useCallback((id: string) => {
    setFocusedId(id);
    if (isMobile) setMobileView('map');
  }, [isMobile]);

  // Mobile view toggle
  const [mobileView, setMobileView] = useState<'list' | 'map'>(() => searchParams.get('view') === 'map' ? 'map' : 'list');

  const [filtersOpen, setFiltersOpen] = useState(() => {
    const open = sessionStorage.getItem('sapsap_results_filters') === '1';
    sessionStorage.removeItem('sapsap_results_filters');
    return open;
  });
  const [aiOpen, setAiOpen] = useState(false);
  useEffect(() => {
    if (focusedId && (isMobile || results.length > 0) && !results.some(property => property.id === focusedId)) setFocusedId(null);
  }, [results, focusedId]);
  const selected = results.find(p => p.id === focusedId);
  const focusScrolled = useRef(false);
  useEffect(() => {
    if (isMobile || focusScrolled.current || !focusedId || !searchParams.get('focus')) return;
    const el = cardRefs.current[focusedId];
    if (el) { focusScrolled.current = true; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });
  const openProperty = useCallback((id: string) => {
    try { sessionStorage.setItem('sapsap_results_scroll', String(window.scrollY)); } catch { /* noop */ }
    navigate(`/property/${encodeURIComponent(id)}`);
  }, [navigate]);
  // Retour depuis une fiche : reprendre exactement là où l'utilisateur était
  useEffect(() => {
    if (!results.length) return;
    let y: string | null = null;
    try { y = sessionStorage.getItem('sapsap_results_scroll'); } catch { /* noop */ }
    if (y === null) return;
    try { sessionStorage.removeItem('sapsap_results_scroll'); } catch { /* noop */ }
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: Number(y) || 0 })));
  }, [results.length]);
  const noHover = useCallback((_id: string | null) => {}, []);

  const handleBottomNav = (tab: string) => {
    switch (tab) {
      case 'home':
      case 'map': navigate('/'); break;
      case 'search': setMobileView('list'); break;
      case 'favorites': navigate('/?favorites=1'); break;
      case 'profile': navigate('/mon-compte'); break;
    }
  };

  const firstQueryRun = useRef(true);
  useEffect(() => {
    if (firstQueryRun.current) { firstQueryRun.current = false; return; }
    window.scrollTo({ top: 0 });
  }, [appliedQuery]);

  // Chips filtres actifs (Recognition over recall)
  const activeChips: { key: string; label: string; onRemove: () => void }[] = [];
  if (filters.type !== 'all') activeChips.push({ key: 'type', label: getTypeLabel(filters.type), onRemove: () => persistFilters({ ...filters, type: 'all' }) });
  if (filters.quartier !== 'all') activeChips.push({ key: 'q', label: filters.quartier, onRemove: () => persistFilters({ ...filters, quartier: 'all' }) });
  if (filters.minBedrooms > 0) activeChips.push({ key: 'br', label: `${filters.minBedrooms}+ ch.`, onRemove: () => persistFilters({ ...filters, minBedrooms: 0 }) });
  if (datesActive) activeChips.push({ key: 'dates', label: `${shortStayDate(stayIn)} → ${shortStayDate(stayOut)}`, onRemove: () => applyDates('', '') });
  if (filters.hasVirtualTour) activeChips.push({ key: 'vt', label: 'Visite 360°', onRemove: () => persistFilters({ ...filters, hasVirtualTour: false }) });

  const persistFilters = (f: FilterState) => {
    try { localStorage.setItem(FILTERS_KEY, JSON.stringify(f)); } catch { /* noop */ }
    setFilters(f);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <PageSeo title="Logements meublés disponibles | SapSapHouse" description="Parcourez sur liste ou sur carte les logements meublés disponibles au Burkina Faso, avec prix, quartier et filtres." path="/resultats" heading="Logements meublés disponibles au Burkina Faso" />
      {isMobile ? (
        <header
          className="sticky top-0 z-30 bg-card/95 backdrop-blur-md border-b border-border"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="px-3 h-14 flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')} aria-label="Retour à l’accueil" className="shrink-0 rounded-full"><ArrowLeft className="h-5 w-5" /></Button>
            <Button variant="ghost" onClick={() => navigate('/search')} className="min-w-0 flex-1 justify-start text-left px-2"><span className="truncate">{appliedQuery || 'Explorer les logements'}</span></Button>
            <Button variant="ghost" size="icon" aria-label="SapSap AI" title="SapSap AI" onClick={() => { setFiltersOpen(false); setAiOpen(true); }} className="shrink-0 text-muted-foreground"><Sparkles className="h-4 w-4" /></Button>
            <StayDatesPicker compact checkIn={stayIn} checkOut={stayOut} onApply={applyDates} />
            <Button variant="ghost" size="icon" aria-label="Filtres" title="Filtres" onClick={() => { setAiOpen(false); setFiltersOpen(true); }} className="shrink-0"><SlidersHorizontal className="h-4 w-4" /></Button>
          </div>
          <div className="flex gap-4 px-4 overflow-x-auto scrollable border-t border-border/50" role="tablist" aria-label="Type de logement">
            {[{ value: 'all', label: 'Tous', emoji: '' }, ...PROPERTY_TYPES].map(type => <Button key={type.value} variant="ghost" role="tab" aria-selected={filters.type === type.value} className={`shrink-0 rounded-none px-0 h-11 text-xs border-b-2 ${filters.type === type.value ? 'border-secondary text-primary' : 'border-transparent text-muted-foreground'}`} onClick={() => persistFilters({ ...filters, type: type.value })}>{type.value !== 'all' && <PropertyTypeIcon type={type.value} size={16} className="mr-1" />}{type.label}</Button>)}
          </div>
          {activeChips.length > 0 && <div className="flex gap-2 px-4 pb-2 overflow-x-auto scrollable">{activeChips.map(chip => <Button key={chip.key} variant="outline" size="sm" onClick={chip.onRemove} className="shrink-0 h-7 text-xs">{chip.label}<X className="h-3 w-3 ml-1" /></Button>)}</div>}
        </header>
      ) : (
        <Header />
      )}

      {/* Sub-header : query + count + chips (desktop) */}
      {!isMobile && (
        <div ref={subHeaderRef} className="sticky top-16 z-20 bg-background/95 backdrop-blur-md border-b border-border">
          <div className="container mx-auto px-4 py-2">
            <div className="flex items-center gap-3">
              <button onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate('/')} className="shrink-0 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-4 w-4" /> Retour
              </button>
              {appliedQuery && (
                <p className="shrink-0 font-display text-base font-bold text-foreground truncate max-w-[16rem]">« {appliedQuery} »</p>
              )}
              <div className={`min-w-0 ${compactDesktopCriteria ? 'ml-auto' : 'flex-1'}`}>
                <FilterBar
                  compact={compactDesktopCriteria}
                  onFilterChange={persistFilters}
                  onReset={() => persistFilters(DEFAULT_FILTERS)}
                  quartiers={filterOpts.quartiers}
                  totalCount={allProps.length}
                  filteredCount={results.length}
                  favoritesCount={favorites.size}
                  showFavoritesOnly={false}
                  onToggleFavoritesView={() => {}}
                  computeFilteredCount={() => results.length}
                  externalFilters={filters}
                  priceBounds={{ min: filterOpts.priceMin, max: filterOpts.priceMax }}
                  availableTypeValues={filterOpts.typeValues}
                  onAfterApply={persistFilters}
                />
              </div>
              <StayDatesPicker compact={datesActive} checkIn={stayIn} checkOut={stayOut} onApply={applyDates} />
            </div>

            {!compactDesktopCriteria && activeChips.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {activeChips.map(c => (
                  <button
                    key={c.key}
                    onClick={c.onRemove}
                    className="inline-flex items-center gap-1.5 bg-primary/10 hover:bg-primary/15 text-primary text-xs font-semibold px-3 py-1.5 rounded-full transition-colors"
                  >
                    {c.label}
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* === Main split layout : cards + map === */}
      <main
        className="flex-1 w-full"
        style={{ paddingBottom: isMobile ? 'calc(72px + env(safe-area-inset-bottom))' : 0 }}
      >
        {isMobile ? (
          <>
            <div className="fixed left-0 right-0 z-10" style={{ top: `calc(${activeChips.length ? 144 : 104}px + env(safe-area-inset-top))`, bottom: 'calc(56px + env(safe-area-inset-bottom))', visibility: mobileView === 'map' ? 'visible' : 'hidden', pointerEvents: mobileView === 'map' ? 'auto' : 'none' }}>
              <ListingMap properties={results} activeId={focusedId} favorites={favorites} onHover={noHover} onOpen={openProperty} onToggleFavorite={toggleFavorite} mobile visible={mobileView === 'map'} onSelect={setFocusedId} />
            </div>
            <div className={`px-4 pt-1 pb-20 ${mobileView === 'map' ? 'hidden' : ''}`}>
              {results.length === 0 ? <div className="py-20 text-center"><p className="font-semibold">{datesActive ? 'Aucun logement libre sur ces dates' : 'Aucun logement ne correspond'}</p>{datesActive ? <Button variant="ghost" onClick={() => applyDates('', '')} className="mt-2 text-muted-foreground">Voir toutes les dates</Button> : <Button variant="ghost" onClick={() => setFiltersOpen(true)} className="mt-2 text-muted-foreground">Ajuster mes critères</Button>}</div> : <div className="space-y-4 py-3">{results.map(p => <ImmersiveListingCard key={p.id} property={p} favorite={favorites.has(p.id)} onOpen={openProperty} onToggleFavorite={toggleFavorite} onShowOnMap={(id) => { setFocusedId(id); setMobileView('map'); }} />)}</div>}
            </div>
            <AnimatePresence>{mobileView === 'map' && selected && <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} className="fixed left-3 right-3 z-40 bg-card rounded-lg px-3 shadow-elevation-3 border border-border" style={{ bottom: 'calc(120px + env(safe-area-inset-bottom))' }}>
              <Button variant="ghost" size="icon" aria-label="Fermer l’aperçu" onClick={() => setFocusedId(null)} className="absolute -top-10 right-0 h-8 w-8 rounded-full bg-card shadow-elevation-1"><X className="h-4 w-4" /></Button>
              <MobileDiscoveryCard property={selected} favorite={favorites.has(selected.id)} onOpen={openProperty} onToggleFavorite={toggleFavorite} />
            </motion.div>}</AnimatePresence>
            <div className="fixed left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 rounded-full bg-card/60 backdrop-blur-md border border-border/50 shadow-elevation-2 p-1" style={{ bottom: 'calc(72px + env(safe-area-inset-bottom))' }}>
              <Button variant="ghost" onClick={() => setMobileView(v => v === 'list' ? 'map' : 'list')} className="rounded-full h-9 px-4 gap-2 text-foreground hover:bg-card/70">
                {mobileView === 'list' ? <><MapIcon className="h-4 w-4" /> Carte</> : <><ListIcon className="h-4 w-4" /> Liste</>}
              </Button>
              <span className="h-5 w-px bg-border" aria-hidden />
              <Button variant="ghost" size="icon" aria-label="Décrire mon logement idéal avec SapSap AI" title="SapSap AI" onClick={() => { setFiltersOpen(false); setAiOpen(true); }} className="rounded-full h-9 w-9 text-secondary hover:bg-card/70"><Sparkles className="h-4 w-4" /></Button>
            </div>
            <MobileDraggableDrawer open={filtersOpen} onClose={() => setFiltersOpen(false)} maxHeightVh={90} initialHeightVh={75} snapPoints={[0, 75, 90]} overlayZIndex={210} drawerZIndex={211}>
              <FilterBar forceOpen externalFilters={filters} quartiers={filterOpts.quartiers} totalCount={allProps.length} filteredCount={results.length} priceBounds={{ min: filterOpts.priceMin, max: filterOpts.priceMax }} availableTypeValues={filterOpts.typeValues} onFilterChange={f => { persistFilters(f); setFiltersOpen(false); }} onReset={() => { persistFilters(DEFAULT_FILTERS); setFiltersOpen(false); }} />
            </MobileDraggableDrawer>
            <AIDescribeSheet open={aiOpen} onClose={() => setAiOpen(false)} />
          </>
        ) : (
          <div className="container mx-auto px-4 py-4 grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-5">
            {/* Colonne biens */}
            <div className="min-w-0 space-y-3">
              {!mapZone.trim() && !hasUserFilter && desktopResults.length > 0 && (
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary">Biens phares de la zone</p>
              )}
              {zoneResults.length === 0 && mapZone.trim() ? (
                <div className="text-center py-20 bg-card border border-border rounded-xl">
                  <p className="text-base font-semibold text-foreground">Aucun bien à « {mapZone.trim()} »</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => setMapZone('')}>Effacer la zone</Button>
                </div>
              ) : desktopResults.length === 0 ? (
                <div className="text-center py-20 bg-card border border-border rounded-xl">
                  <p className="text-base font-semibold text-foreground">{datesActive ? 'Aucun logement libre sur ces dates' : 'Aucun bien ne correspond'}</p>
                  <p className="text-sm text-muted-foreground mt-1">{datesActive ? 'Essayez des dates proches ou retirez le filtre de dates.' : "Essayez d'élargir vos critères."}</p>
                  {datesActive && <Button variant="outline" size="sm" className="mt-3" onClick={() => applyDates('', '')}>Voir toutes les dates</Button>}
                </div>
              ) : (<div className="grid grid-cols-2 xl:grid-cols-3 gap-3">{zoneResults.map((p) => (
                <ImmersiveListingCard
                  key={p.id}
                  ref={(el) => { cardRefs.current[p.id] = el; }}
                  property={p}
                  active={(hoveredId || listHoverId || focusedId) === p.id}
                  favorite={favorites.has(p.id)}
                  onHover={handleCardHover}
                  onOpen={openProperty}
                  onToggleFavorite={toggleFavorite}
                  subtleCta
                />
              ))}</div>)}
            </div>

            {/* Carte synchronisée */}
            <aside onMouseEnter={keepMapFocus} onMouseLeave={releaseMapFocus}>
              <div className="sticky rounded-3xl overflow-hidden border border-border shadow-elevation-1 relative" style={{ top: `calc(4rem + ${subHeaderH}px + 1rem)`, height: `calc(100dvh - 4rem - ${subHeaderH}px - 2rem)` }}>
                <div ref={zoneBoxRef} className="absolute top-2.5 left-2.5 z-[500] w-[min(11.5rem,calc(100%-4.5rem))]">
                  <div className="flex items-center gap-1 h-7 pl-2 pr-0.5 rounded-full bg-card/65 backdrop-blur-md transition-colors hover:bg-card/90 focus-within:bg-card/95">
                    <Search className="h-3 w-3 text-muted-foreground shrink-0" />
                    <input
                      aria-label="Rechercher un quartier ou une ville"
                      value={mapZone}
                      onChange={(e) => setMapZone(e.target.value)}
                      onFocus={() => setZoneOpen(false)}
                      placeholder="Quartier ou ville…"
                      className="flex-1 min-w-0 bg-transparent text-xs text-foreground placeholder:text-muted-foreground/80 outline-none"
                    />
                    {mapZone && (
                      <Button variant="ghost" size="icon" aria-label="Effacer la zone" onClick={() => { setMapZone(''); setZoneOpen(false); }} className="shrink-0 h-6 w-6 rounded-full text-muted-foreground hover:text-foreground">
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon"
                      aria-label="Choisir un quartier ou une ville dans la liste"
                      aria-expanded={zoneOpen}
                      onClick={() => setZoneOpen(o => !o)}
                      className="shrink-0 h-6 w-6 rounded-full text-muted-foreground hover:text-foreground"
                    >
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${zoneOpen ? 'rotate-180' : ''}`} />
                    </Button>
                  </div>
                  <AnimatePresence>
                    {zoneOpen && (
                      <motion.ul
                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.98 }}
                        transition={{ duration: 0.16 }}
                        className="mt-1.5 max-h-52 overflow-y-auto rounded-2xl border border-border/60 bg-card/95 backdrop-blur-md shadow-elevation-2 p-1"
                      >
                        {zoneMatches.length === 0 ? (
                          <li className="px-2.5 py-2 text-[11px] text-muted-foreground">Aucun quartier ne correspond</li>
                        ) : zoneMatches.map(z => (
                          <li key={z.name}>
                            <Button variant="ghost"
                              onClick={() => { setMapZone(z.name); setZoneOpen(false); }}
                              className={`w-full h-auto flex items-center justify-start rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-secondary/10 ${norm(mapZone) === norm(z.name) ? 'bg-secondary/10 font-semibold text-primary' : 'text-foreground'}`}
                            >
                              <span className="truncate">{z.name}</span>
                            </Button>
                          </li>
                        ))}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </div>
                <ListingMap
                  properties={zoneResults}
                  activeId={hoveredId || listHoverId || focusedId}
                  centerId={listHoverId || focusedId}
                  overviewProperties={mapOverview}
                  favorites={favorites}
                  onHover={handleMapHover}
                  onOpen={openProperty}
                  onToggleFavorite={toggleFavorite}
                />
              </div>
            </aside>
          </div>
        )}
      </main>

      {isMobile && (
        <MobileBottomNav
          activeTab="search"
          onTabChange={handleBottomNav}
          favoritesCount={favorites.size}
        />
      )}
    </div>
  );
};

export default function ResultsRoute() {
  const isMobile = useIsMobile();
  const [params] = useSearchParams();
  const propertyMap = params.get('propertyMap');
  return !isMobile && propertyMap ? <PropertyMapPage propertyId={propertyMap} /> : <ResultatsPage />;
}
