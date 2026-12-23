import { useCardText } from '@/hooks/useCardText';
import { cardHighlights } from '@/lib/cardHighlights';
import PropertyTypeIcon from '@/components/PropertyTypeIcon';
import CardDescription from './CardDescription';
import { cardType } from '@/lib/cardText';
import { forwardRef } from 'react';
import { Heart, MapPin, Camera } from 'lucide-react';
import { type Property } from '@/lib/mockData';
import { displayPrice } from './ListingMap';

interface Props {
  property: Property;
  active: boolean;
  favorite: boolean;
  onHover: (id: string | null) => void;
  onOpen: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

const ListingCard = forwardRef<HTMLDivElement, Props>(({ property: p, active, favorite, onHover, onOpen, onToggleFavorite }, ref) => {
  const { title, place } = useCardText();
  const { value, mode } = displayPrice(p);
  return (
    <div
      ref={ref}
      onMouseEnter={() => onHover(p.id)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onOpen(p.id)}
      className={`flex gap-4 p-3 rounded-2xl bg-card border cursor-pointer transition-all ${active ? 'border-secondary shadow-elevation-2' : 'border-border hover:shadow-elevation-1'}`}
    >
      <div className="relative w-52 xl:w-60 shrink-0 aspect-[4/3] rounded-xl overflow-hidden bg-muted">
        {p.images?.[0] && <img src={p.images[0]} alt={p.title} loading="lazy" className="w-full h-full object-cover" />}
        <div className="hidden lg:flex absolute top-2 left-2 gap-1">
          <span className="rounded-full bg-card/95 px-2 py-1 text-[10px] font-medium">{cardType(p.type, !!p.parent_id)}</span>
          {p.virtual_tour_url && <span className="flex items-center gap-1 rounded-full bg-card/95 px-2 py-1 text-[10px]"><Camera size={12} />360°</span>}
        </div>
        <span className="hidden lg:block absolute bottom-2 left-2 rounded-full bg-foreground/35 backdrop-blur-md border border-primary-foreground/20 px-2.5 py-1.5 text-xs font-bold text-primary-foreground">{new Intl.NumberFormat('fr-FR').format(value)} {p.currency || 'FCFA'} /nuit</span>
      </div>
      <div className="flex-1 min-w-0 flex flex-col py-1">
        <div className="flex items-start gap-2">
          <h3 className="flex-1 text-[15px] font-semibold text-foreground leading-snug line-clamp-1"><PropertyTypeIcon type={p.type} size={16} className="hidden lg:inline-flex mr-1.5" />{title(p)}</h3>
          <button
            onClick={(e) => { e.stopPropagation(); onToggleFavorite(p.id); }}
            aria-label="Coup de cœur"
            className="h-8 w-8 -mt-1 rounded-full flex items-center justify-center hover:bg-muted"
          >
            <Heart className={`h-[18px] w-[18px] ${favorite ? 'fill-secondary text-secondary' : 'text-muted-foreground'}`} />
          </button>
        </div>
        <CardDescription description={p.description} />
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5"><MapPin className="hidden lg:block h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{place(p)}</span></p>
        <ul className="lg:hidden mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          {cardHighlights(p).map(h => <li key={h.key} className="after:content-['·'] after:ml-2 last:after:content-none">{h.label}</li>)}
        </ul>
        <div className="lg:hidden mt-auto flex items-end justify-between pt-3">
          <span className="text-base font-bold text-secondary">
            {new Intl.NumberFormat('fr-FR').format(value)} FCFA<span className="text-xs font-medium text-muted-foreground"> / {mode}</span>
          </span>
        </div>
      </div>
    </div>
  );
});
ListingCard.displayName = 'ListingCard';
export default ListingCard;
