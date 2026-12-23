import PropertyTypeIcon from '@/components/PropertyTypeIcon';
import { useState, useMemo, useEffect } from 'react';
import { SlidersHorizontal, X, Heart, RotateCcw, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { motion, AnimatePresence } from 'framer-motion';
import { useIsMobile } from '@/hooks/use-mobile';
import { PROPERTY_TYPES, CHAR_CHECKS } from '@/lib/mockData';
import type { Property } from '@/lib/mockData';
import MobileDraggableDrawer from '@/components/MobileDraggableDrawer';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';

export interface FilterState {
  type: string;
  quartier: string;
  minPrice: number;
  maxPrice: number;
  minBedrooms: number;
  hasVirtualTour: boolean;
  onlyAvailable: boolean;
  surfaceRange: string;
  characteristics: string[];
  minSurface: number;
}

interface FilterBarProps {
  onFilterChange: (filters: FilterState) => void;
  onReset?: () => void;
  quartiers: string[];
  totalCount: number;
  filteredCount: number;
  favoritesCount?: number;
  showFavoritesOnly?: boolean;
  onToggleFavoritesView?: () => void;
  allProperties?: Property[];
  computeFilteredCount?: (filters: FilterState) => number;
  externalFilters?: FilterState;
  forceOpen?: boolean;
  /** Icon-only trigger, opt-in for desktop results with selected criteria. */
  compact?: boolean;
  /** Real price bounds derived from the current dataset. Optional — falls back to defaults. */
  priceBounds?: { min: number; max: number };
  /** Property type values that actually have at least one matching property. */
  availableTypeValues?: string[];
  /** Optional callback fired after Apply, e.g. to navigate to a results page. */
  onAfterApply?: (filters: FilterState) => void;
}

export const DEFAULT_FILTERS: FilterState = {
  type: 'all',
  quartier: 'all',
  minPrice: 0,
  maxPrice: 2000000,
  minBedrooms: 0,
  hasVirtualTour: false,
  onlyAvailable: false,
  surfaceRange: 'all',
  characteristics: [],
  minSurface: 0,
};

const SURFACE_RANGES = [
  { value: 'all', label: 'Toutes' },
  { value: '<50', label: '< 50m²' },
  { value: '50-150', label: '50–150m²' },
  { value: '150-300', label: '150–300m²' },
  { value: '>300', label: '> 300m²' },
];

const fmt = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n);

// Keys that should use OR logic within their group (mutually exclusive choices)
const OR_GROUPS = [
  ['unit_entire', 'unit_room'],
  ['bed_1', 'bed_2', 'bed_3', 'bed_4plus'],
  ['bath_1', 'bath_2plus'],
];

const CHAR_GROUPS = [
  {
    title: 'Type de location',
    items: [
      { key: 'unit_entire', label: 'Logement entier' },
      { key: 'unit_room', label: 'Chambre' },
    ],
  },
  {
    title: 'Pièces & Surface',
    items: [
      { key: 'bed_1', label: '1 chambre' },
      { key: 'bed_2', label: '2 chambres' },
      { key: 'bed_3', label: '3 chambres' },
      { key: 'bed_4plus', label: '4 chambres et +' },
      { key: 'bath_1', label: '1 salle de bain' },
      { key: 'bath_2plus', label: '2 salles de bain +' },
    ],
  },
  {
    title: 'Équipements essentiels',
    items: [
      { key: 'clim', label: 'Climatisation' },
      { key: 'generator', label: 'Groupe électrogène' },
      { key: 'water', label: 'Eau courante' },
      { key: 'water_tower', label: "Château d'eau" },
      { key: 'wifi', label: 'WiFi / Internet' },
      { key: 'kitchen', label: 'Cuisine équipée' },
      { key: 'fridge', label: 'Réfrigérateur' },
      { key: 'stove', label: 'Cuisinière' },
    ],
  },
  {
    title: 'Confort & Extérieur',
    items: [
      { key: 'furnished', label: 'Meublé' },
      { key: 'tv', label: 'Télévision' },
      { key: 'terrace', label: 'Terrasse / Balcon' },
      { key: 'garden', label: 'Jardin / Cour' },
      { key: 'pool', label: 'Piscine' },
      { key: 'parking_int', label: 'Parking intérieur' },
      { key: 'parking_ext', label: 'Parking extérieur' },
    ],
  },
  {
    title: 'Sécurité & Accès',
    items: [
      { key: 'guardian', label: 'Gardien 24h/24' },
      { key: 'fenced', label: 'Clôturé' },
      { key: 'auto_gate', label: 'Portail automatique' },
      { key: 'cameras', label: 'Caméras de surveillance' },
      { key: 'paved_road', label: 'Route goudronnée' },
      { key: 'pmr', label: 'Accès facile (PMR)' },
    ],
  },
  {
    title: 'Standing',
    items: [
      { key: 'is_new', label: 'Neuf' },
      { key: 'renovated', label: 'Rénové récemment' },
      { key: 'pets', label: 'Animaux acceptés' },
    ],
  },
];

const FilterBar = ({
  onFilterChange,
  onReset,
  quartiers,
  totalCount,
  filteredCount,
  favoritesCount = 0,
  showFavoritesOnly = false,
  onToggleFavoritesView,
  computeFilteredCount,
  externalFilters,
  forceOpen = false,
  compact = false,
  priceBounds,
  availableTypeValues,
  onAfterApply,
}: FilterBarProps) => {
  // Real bounds from the dataset, with safe fallbacks.
  const PRICE_MIN = priceBounds?.min ?? 20000;
  const PRICE_MAX = priceBounds?.max ?? 2000000;
  // Show ALL property types from the catalog so users can discover every
  // available category, even if no listing currently matches. Types with
  // zero matches are still selectable but visually faded.
  const visibleTypes = PROPERTY_TYPES;
  const typeHasMatches = (value: string) =>
    !availableTypeValues || availableTypeValues.includes(value);

  // Build a defaults object that respects the real dataset bounds.
  const dynamicDefaults: FilterState = {
    ...DEFAULT_FILTERS,
    minPrice: PRICE_MIN,
    maxPrice: PRICE_MAX,
  };
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<FilterState>(dynamicDefaults);
  const [applied, setApplied] = useState<FilterState>(dynamicDefaults);
  const isMobile = useIsMobile();

  // Sync with external filters (from IDX tags, quartier clicks, etc.)
  useEffect(() => {
    if (externalFilters) {
      setApplied(externalFilters);
      setDraft(externalFilters);
    }
  }, [externalFilters]);

  // When drawer opens, always sync draft with current applied state
  useEffect(() => {
    if (isOpen) {
      setDraft(applied);
    }
  }, [isOpen]);

  const activeCount = [
    applied.type !== 'all',
    applied.quartier !== 'all',
    applied.minPrice > PRICE_MIN || applied.maxPrice < PRICE_MAX,
    applied.minBedrooms > 0,
    applied.hasVirtualTour,
    applied.onlyAvailable,
    applied.surfaceRange !== 'all',
    applied.characteristics.length > 0,
    applied.minSurface > 0,
  ].filter(Boolean).length;

  const summaryParts: string[] = [];
  if (applied.type !== 'all') {
    const t = PROPERTY_TYPES.find(t => t.value === applied.type);
    if (t) summaryParts.push(t.label);
  }
  if (applied.quartier !== 'all') summaryParts.push(applied.quartier);
  if (applied.characteristics.length > 0) summaryParts.push(`${applied.characteristics.length} caract.`);
  const summary = summaryParts.length > 0
    ? `${summaryParts.join(' · ')} · ${fmt(applied.minPrice)} – ${fmt(applied.maxPrice)} FCFA`
    : null;

  const dots = Array.from({ length: 3 }, (_, i) => i < activeCount);

  // Real-time draft count
  const draftCount = useMemo(() => {
    if (computeFilteredCount) return computeFilteredCount(draft);
    return filteredCount;
  }, [draft, computeFilteredCount, filteredCount]);

  const handleApply = () => {
    setApplied(draft);
    onFilterChange(draft);
    setIsOpen(false);
    if (onAfterApply) onAfterApply(draft);
  };

  const handleReset = () => {
    setDraft(dynamicDefaults);
    setApplied(dynamicDefaults);
    setIsOpen(false);
    if (onReset) onReset();
    else onFilterChange(dynamicDefaults);
  };

  const handleClose = () => setIsOpen(false);

  const toggleType = (type: string) => {
    setDraft(d => ({ ...d, type: d.type === type ? 'all' : type }));
  };

  const toggleChar = (key: string) => {
    setDraft(d => {
      const chars = d.characteristics.includes(key)
        ? d.characteristics.filter(c => c !== key)
        : [...d.characteristics, key];
      return { ...d, characteristics: chars };
    });
  };

  const filterContent = (
    <div className="p-5 space-y-6">
      {/* 7 TYPES OFFICIELS */}
      <Accordion type="single" collapsible defaultValue="type">
      <AccordionItem value="type">
        <AccordionTrigger className="text-sm">Type de logement</AccordionTrigger>
        <AccordionContent>
        <div className="grid grid-cols-2 gap-2">
          {visibleTypes.map(t => {
            const hasMatches = typeHasMatches(t.value);
            const isActive = draft.type === t.value;
            return (
              <button
                key={t.value}
                onClick={() => toggleType(t.value)}
                title={hasMatches ? t.label : `${t.label} — aucun bien disponible actuellement`}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium border transition-all active:scale-[0.98] ${
                  isActive
                    ? 'bg-primary/10 border-primary text-primary'
                    : hasMatches
                      ? 'bg-muted/50 border-transparent text-foreground hover:bg-muted'
                      : 'bg-muted/30 border-transparent text-muted-foreground/60 hover:bg-muted/60'
                }`}
              >
                <PropertyTypeIcon type={t.value} size={16} />
                <span className="text-xs">{t.label}</span>
                {isActive && <Check className="h-3.5 w-3.5 ml-auto" />}
              </button>
            );
          })}
        </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="quartier"><AccordionTrigger className="text-sm">Quartier</AccordionTrigger><AccordionContent>
        <Select value={draft.quartier} onValueChange={quartier => setDraft(d => ({ ...d, quartier }))}><SelectTrigger><SelectValue placeholder="Tous les quartiers" /></SelectTrigger><SelectContent><SelectItem value="all">Tous les quartiers</SelectItem>{quartiers.map(q => <SelectItem key={q} value={q}>{q}</SelectItem>)}</SelectContent></Select>
      </AccordionContent></AccordionItem>
      {/* PRIX */}
      <AccordionItem value="budget"><AccordionTrigger className="text-sm">Budget mensuel</AccordionTrigger><AccordionContent>
        <h4 className="text-xs text-muted-foreground mb-1">Prix (FCFA/nuit)</h4>
        <p className="text-sm font-semibold text-foreground mb-3">
          {fmt(draft.minPrice)} — {fmt(draft.maxPrice)}
        </p>
        <Slider
          value={[
            Math.max(PRICE_MIN, Math.min(PRICE_MAX, draft.minPrice)),
            Math.max(PRICE_MIN, Math.min(PRICE_MAX, draft.maxPrice)),
          ]}
          onValueChange={([min, max]) => setDraft(d => ({ ...d, minPrice: min, maxPrice: max }))}
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={Math.max(1000, Math.round((PRICE_MAX - PRICE_MIN) / 200 / 1000) * 1000)}
        />
      </AccordionContent></AccordionItem>

      {/* CARACTÉRISTIQUES — GROUPED CHECKBOXES */}
      {CHAR_GROUPS.map(group => (
        <AccordionItem key={group.title} value={group.title}><AccordionTrigger className="text-sm">{group.title}</AccordionTrigger><AccordionContent>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            {group.items.map(item => (
              <label key={item.key} className="flex items-center gap-2 cursor-pointer group">
                <Checkbox
                  checked={draft.characteristics.includes(item.key)}
                  onCheckedChange={() => toggleChar(item.key)}
                  className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                <span className="text-sm text-foreground group-hover:text-primary transition-colors">{item.label}</span>
              </label>
            ))}
          </div>
          {group.title === 'Pièces & Surface' && (
            <div className="mt-3">
              <p className="text-xs text-muted-foreground mb-1">Surface minimum : <span className="font-semibold text-foreground">{draft.minSurface > 0 ? `${draft.minSurface} m²` : 'Aucune'}</span></p>
              <Slider
                value={[draft.minSurface]}
                onValueChange={([v]) => setDraft(d => ({ ...d, minSurface: v }))}
                min={0}
                max={500}
                step={10}
              />
            </div>
          )}
        </AccordionContent></AccordionItem>
      ))}

      {/* OPTIONS */}
      <AccordionItem value="options"><AccordionTrigger className="text-sm">Visite virtuelle</AccordionTrigger><AccordionContent>
        <button
          onClick={() => setDraft(d => ({ ...d, hasVirtualTour: !d.hasVirtualTour }))}
          className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium border transition-all active:scale-[0.98] ${
            draft.hasVirtualTour
              ? 'bg-primary/10 border-primary text-primary'
              : 'bg-muted/50 border-transparent text-foreground hover:bg-muted'
          }`}
        >
          <span>🔭</span>
          <span>Visite 360° disponible</span>
          {draft.hasVirtualTour && <Check className="h-3.5 w-3.5 ml-auto" />}
        </button>
      </AccordionContent></AccordionItem>
      </Accordion>

      {/* Spacer pour ne pas que le contenu soit caché derrière la barre d'actions sticky */}
      {forceOpen && <div aria-hidden className="h-20" />}

      {/* Actions — sticky en bas dans le drawer mobile (forceOpen) */}
      <div
        className={
          forceOpen
            ? 'sticky bottom-0 left-0 right-0 -mx-4 px-4 pt-3 pb-3 bg-card border-t border-border flex gap-3 z-10'
            : 'flex gap-3 pt-2'
        }
        style={forceOpen ? { paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))', boxShadow: '0 -8px 16px -8px rgba(0,0,0,0.08)' } : undefined}
      >
        <Button variant="outline" onClick={handleReset} className="flex-1 gap-2 hover:bg-muted active:scale-[0.98]">
          <RotateCcw className="h-3.5 w-3.5" />
          Réinitialiser
        </Button>
        <Button
          onClick={handleApply}
          className="flex-1 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.98]"
        >
          <Check className="h-3.5 w-3.5" />
          Appliquer
        </Button>
      </div>
    </div>
  );

  if (forceOpen) {
    return <div className="w-full">{filterContent}</div>;
  }

  const TriggerButton = compact ? Button : 'button';
  return (
    <div className={compact ? 'w-full' : 'w-full mb-4'}>
      {/* Pill Bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <TriggerButton
          {...(compact ? { variant: 'ghost' as const, size: 'icon' as const } : {})}
          aria-label="Filtres"
          title={compact ? 'Modifier les filtres sélectionnés' : 'Filtres'}
          onClick={() => setIsOpen(!isOpen)}
          className={compact ? 'relative shrink-0 text-primary' : 'inline-flex items-center gap-2 bg-card border border-border rounded-full px-4 py-2 text-sm font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all shadow-sm'}
          style={compact ? undefined : { maxHeight: 36 }}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
          {compact ? <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-secondary" /> : summary ? (
            <span className="truncate max-w-[260px]">⚙️ {summary}</span>
          ) : (
            <>
              Filtres
              <span className="flex gap-0.5 ml-1">
                {dots.map((active, i) => (
                  <span key={i} className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-primary' : 'bg-muted-foreground/30'}`} />
                ))}
              </span>
            </>
          )}
        </TriggerButton>

        {onToggleFavoritesView && (
          <button
            onClick={onToggleFavoritesView}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition-all border active:scale-[0.98] ${
              showFavoritesOnly
                ? 'bg-secondary text-secondary-foreground border-secondary'
                : 'bg-card text-muted-foreground border-border hover:border-secondary/50'
            }`}
            style={{ maxHeight: 36 }}
          >
            <Heart className={`h-3.5 w-3.5 ${showFavoritesOnly ? 'fill-current' : ''}`} />
            {favoritesCount > 0 && (
              <Badge className="h-4 min-w-4 px-1 text-[10px] bg-secondary/20 text-secondary">
                {favoritesCount}
              </Badge>
            )}
          </button>
        )}


      </div>

      {/* Drawer/Dropdown */}
      <AnimatePresence>
        {isOpen && !isMobile && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-foreground/20 z-40"
              onClick={handleClose}
            />

            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
              className="z-50 bg-card border border-border shadow-lg absolute left-0 right-0 mt-2 rounded-xl max-h-[70vh] overflow-y-auto"
              style={{ position: 'relative' }}
              onClick={(e) => e.stopPropagation()}
            >
              {filterContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Mobile: draggable drawer */}
      <MobileDraggableDrawer
        open={isOpen && isMobile}
        onClose={handleClose}
        maxHeightVh={85}
        initialHeightVh={65}
        snapPoints={[0, 40, 65, 85]}
        overlayZIndex={140}
        drawerZIndex={141}
      >
        {filterContent}
      </MobileDraggableDrawer>
    </div>
  );
};

export default FilterBar;
