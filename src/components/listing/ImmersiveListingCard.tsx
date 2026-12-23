import { useCardText } from '@/hooks/useCardText';
import PropertyTypeIcon from '@/components/PropertyTypeIcon';
import CardDescription from './CardDescription';
import { cardType } from '@/lib/cardText';
import { forwardRef } from 'react';
import { Heart, MapPin, Camera, Map as MapIcon, Eye, BedDouble, Snowflake, Wifi, Zap, Car, Waves, Maximize } from 'lucide-react';
import { cardHighlights } from '@/lib/cardHighlights';
import { type Property } from '@/lib/mockData';
import { displayPrice } from './ListingMap';
import { Button } from '@/components/ui/button';

const ICONS: Record<string, typeof BedDouble> = { bedrooms: BedDouble, ac: Snowflake, wifi: Wifi, generator: Zap, parking: Car, pool: Waves, surface: Maximize };

interface Props {
  property: Property;
  favorite: boolean;
  active?: boolean;
  onOpen: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onShowOnMap?: (id: string) => void;
  onHover?: (id: string | null) => void;
  subtleCta?: boolean;
  fullTitle?: boolean;
}

/** Vignette immersive (maquette B, paysage) : photo plein cadre, bandeau dépoli en bas sur toute la largeur. */
const ImmersiveListingCard = forwardRef<HTMLDivElement, Props>(({ property: p, favorite, active, onOpen, onToggleFavorite, onShowOnMap, onHover, subtleCta = false }, ref) => {
  const { title, place } = useCardText();
  const { value, mode } = displayPrice(p);
  const DetailButton = subtleCta ? Button : 'button';
  return (
    <div
      ref={ref}
      onMouseEnter={() => onHover?.(p.id)}
      onMouseLeave={() => onHover?.(null)}
      onClick={() => onOpen(p.id)}
      className={`group relative w-full flex flex-col overflow-hidden rounded-2xl bg-muted cursor-pointer shadow-elevation-1 transition-all ${active ? 'ring-2 ring-secondary shadow-elevation-3' : 'hover:shadow-elevation-2'}`}
    >
      <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] overflow-hidden">
        <img src={p.images?.[0] || '/placeholder-property.svg'} alt={title(p)} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <div className="absolute top-3 left-3 hidden lg:flex gap-1.5">
          <span className="rounded-full bg-card/95 px-2.5 py-1 text-xs font-medium text-foreground">{cardType(p.type, !!p.parent_id)}</span>
          {p.virtual_tour_url && <span className="flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-xs text-foreground"><Camera size={12} />360°</span>}
        </div>
        <span className="absolute bottom-3 left-3 hidden lg:block rounded-full bg-foreground/35 backdrop-blur-md border border-primary-foreground/20 px-3.5 py-1.5 text-sm font-bold text-primary-foreground">{new Intl.NumberFormat('fr-FR').format(value)} {p.currency || 'FCFA'}<span className="font-normal opacity-90"> /nuit</span></span>
      </div>

      <span className="lg:hidden absolute top-3 left-3 rounded-full bg-foreground/35 backdrop-blur-md border border-primary-foreground/20 px-3.5 py-1.5 text-sm font-bold text-primary-foreground">
        {new Intl.NumberFormat('fr-FR').format(value)} {p.currency || 'FCFA'}<span className="font-medium opacity-80"> / {mode}</span>
      </span>
      <button
        onClick={(e) => { e.stopPropagation(); onToggleFavorite(p.id); }}
        aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={favorite}
        className="absolute top-3 right-3 h-10 w-10 rounded-full bg-foreground/35 backdrop-blur-md border border-primary-foreground/20 flex items-center justify-center active:scale-90 transition-transform"
      >
        <Heart className={`h-5 w-5 ${favorite ? 'fill-secondary text-secondary' : 'text-primary-foreground'}`} />
      </button>

      {/* Bandeau dépoli pleine largeur */}
      {/* Bandeau dépoli « tiré » sous la photo : chevauche seulement ~5 % du bas de l'image */}
      <div className="relative -mt-[3%] overflow-hidden text-primary-foreground [mask-image:linear-gradient(to_bottom,transparent,black_20px)] lg:mt-0 lg:bg-card lg:text-foreground lg:[mask-image:none]">
        <img src={p.images?.[0] || '/placeholder-property.svg'} alt="" aria-hidden className="lg:hidden absolute inset-0 h-full w-full object-cover object-bottom scale-125 blur-2xl" />
        <div className="lg:hidden absolute inset-0 bg-gradient-to-b from-foreground/15 to-foreground/40" />
        <div className="relative px-4 pt-5 pb-3.5 sm:px-5 sm:pb-4 [text-shadow:0_1px_3px_rgb(0_0_0/0.35)] lg:[text-shadow:none] lg:pt-4">
          {/* Deux lignes réservées : le titre généré n'est jamais coupé au milieu d'un mot et les cartes gardent la même hauteur. */}
          <h3 className="text-[15px] font-semibold leading-snug line-clamp-2 min-h-[2.75em] break-words lg:min-h-0 lg:line-clamp-1"><PropertyTypeIcon type={p.type} size={16} className="hidden lg:inline-flex mr-1.5" />{title(p)}</h3>
          <CardDescription description={p.description} />
          <p className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm opacity-90"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{place(p)}</span></p>
          {/* Hauteur réservée même sans caractéristique : toutes les cartes font la même taille. */}
          <ul className="lg:hidden mt-2 flex h-5 flex-nowrap gap-x-4 overflow-hidden text-xs sm:text-sm">
            {cardHighlights(p).map(s => { const I = ICONS[s.key] || Maximize; return <li key={s.key} className="flex shrink-0 items-center gap-1.5"><I className="h-4 w-4 opacity-90" strokeWidth={1.6} />{s.label}</li>; })}
          </ul>
          <div className="mt-3 flex gap-2">
            {onShowOnMap && (
              <button
                onClick={(e) => { e.stopPropagation(); onShowOnMap(p.id); }}
                aria-label="Voir sur la carte"
                className="h-10 basis-1/4 shrink-0 justify-center px-2 rounded-full bg-primary-foreground/15 backdrop-blur-md border border-primary-foreground/30 flex items-center gap-1.5 text-sm font-medium active:scale-95 transition-transform"
              >
                <MapIcon className="h-4 w-4" /> Carte
              </button>
            )}
            <DetailButton {...(subtleCta ? { variant: 'ghost' as const } : {})}
              onClick={(e) => { e.stopPropagation(); onOpen(p.id); }}
              className={subtleCta ? "h-8 flex-1 min-w-0 rounded-full bg-card/95 text-primary [text-shadow:none] font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors hover:bg-card" : "h-10 flex-1 min-w-0 rounded-full bg-card text-primary font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"}
            >
              <Eye className={subtleCta ? "h-3.5 w-3.5" : "h-4 w-4"} /> Voir le bien
            </DetailButton>
          </div>
        </div>
      </div>
    </div>
  );
});
ImmersiveListingCard.displayName = 'ImmersiveListingCard';
export default ImmersiveListingCard;
