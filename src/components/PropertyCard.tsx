import { useCardText } from '@/hooks/useCardText';
import { nightlyPrice } from '@/lib/pricing';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { MapPin, Eye, Camera, Heart, Map } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCountryConfig } from '@/hooks/useCountryConfig';
import PropertyImage from '@/components/PropertyImage';
import PropertyTypeIcon from '@/components/PropertyTypeIcon';
import CardDescription from '@/components/listing/CardDescription';
import { cardType } from '@/lib/cardText';
import { cardHighlights } from '@/lib/cardHighlights';

interface Property {
  id: string;
  title: string;
  description?: string;
  type: string;
  price: number;
  quartier: string;
  city?: string;
  country_code?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  bedrooms?: number;
  bathrooms?: number;
  surface_area?: number;
  comfort_rating?: number;
  security_rating?: number;
  images?: string[];
  available: boolean;
  virtual_tour_url?: string;
  furnished?: boolean;
  created_at?: string;
  location_type?: 'precise' | 'quartier_only';
  currency?: string;
}

interface PropertyCardProps {
  property: Property;
  onViewDetails: (property: Property) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  onFocusOnMap?: (id: string) => void;
}

const fmt = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n);

const PropertyCard = ({ property, onViewDetails, isFavorite = false, onToggleFavorite, onFocusOnMap }: PropertyCardProps) => {
  const { t } = useTranslation();
  const { title, place } = useCardText();
  const country = useCountryConfig();
  const nightPrice = nightlyPrice(property);
  const imgSrc = property.images?.[0];

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25 }}
      className="group relative bg-card border border-border rounded-xl overflow-hidden shadow-card hover:shadow-warm transition-all duration-300 cursor-pointer"
      onClick={() => onViewDetails(property)}
    >
      {/* Image */}
      <div className="relative h-60 overflow-hidden">
        <PropertyImage src={imgSrc} alt={property.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />

        {/* Badges top-left */}
        <div className="absolute top-3 left-3 flex gap-2 flex-wrap">
          <Badge className="hidden lg:inline-flex bg-card/95 text-foreground text-xs">{cardType(property.type)}</Badge>
          {property.virtual_tour_url && (
            <Badge className="bg-foreground/80 text-card text-xs px-2 py-0.5 gap-1">
              <Camera className="h-3 w-3" /> 360°
            </Badge>
          )}

        </div>
        <div className="absolute bottom-3 right-3 hidden lg:block rounded-full bg-foreground/35 backdrop-blur-md border border-primary-foreground/20 px-3.5 py-1.5 text-sm font-bold text-primary-foreground">
          {fmt(nightPrice)} {property.currency || country.currency_symbol}<span className="font-normal opacity-90"> /nuit</span>
        </div>

        {/* Badge Zone approx. (mode quartier_only) */}
        {property.location_type === 'quartier_only' && (
          <div className="absolute bottom-3 left-3 z-10">
            <span className="text-[10px] bg-card/95 text-amber-700 rounded-full px-2 py-0.5 font-medium border border-amber-200 shadow-sm">
              {t('card.zone_approx')}
            </span>
          </div>
        )}


        {/* Heart */}
        <div className="absolute top-3 right-3">
          {onToggleFavorite && (
            <button
              onClick={(e) => { e.stopPropagation(); onToggleFavorite(property.id); }}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-sm ${
                isFavorite ? 'bg-secondary text-secondary-foreground' : 'bg-card/80 backdrop-blur-sm text-muted-foreground hover:text-secondary'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="flex items-center gap-1.5 font-semibold text-base text-foreground mb-2"><PropertyTypeIcon type={property.type} size={16} className="hidden lg:inline-flex" /><span className="truncate">{title(property)}</span></h3>
        <div className="lg:hidden mb-3 text-lg font-bold text-primary">{fmt(nightPrice)} {property.currency || country.currency_symbol}<span className="text-sm font-normal text-muted-foreground"> /nuit</span></div>
        <CardDescription description={property.description} />
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground mb-2">
          <PropertyTypeIcon type={property.type} size={16} className="lg:hidden" />
          <MapPin className="hidden lg:block h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate lg:whitespace-normal" title={place(property)}>{place(property)}</span>
        </div>
        <ul className="lg:hidden mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          {cardHighlights(property).map(h => <li key={h.key} className="after:content-['·'] after:ml-2 last:after:content-none">{h.label}</li>)}
        </ul>
      </div>

      {/* CTA */}
      <div className="px-4 pb-4 flex gap-2">
        {onFocusOnMap && (
          <Button
            onClick={(e) => { e.stopPropagation(); onFocusOnMap(property.id); }}
            variant="outline" size="icon"
            className="shrink-0 h-9 w-9 border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground"
            title={t('card.voir_carte')}
          >
            <Map className="h-4 w-4" />
          </Button>
        )}
        <Button onClick={(e) => { e.stopPropagation(); onViewDetails(property); }} className="flex-1 text-sm gap-2 bg-primary hover:bg-primary/90 text-primary-foreground">
          <Eye className="h-4 w-4" /> {t('card.voir_fiche')}
        </Button>
      </div>
    </motion.article>
  );
};

export default PropertyCard;
