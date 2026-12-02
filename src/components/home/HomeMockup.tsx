import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import AIDescribeSheet from '@/components/AIDescribeSheet';
import { Button } from '@/components/ui/button';
import HeroSearchSuggestions, { useHeroTypewriter } from '@/components/HeroSearchSuggestions';
import NotificationBell from '@/components/NotificationBell';
import { useAuth } from '@/hooks/useAuth';
import AccountMenu from '@/components/AccountMenu';
import FloatingHousesHero, { type FloatingHouse } from '@/components/FloatingHousesHero';
import { isTypeFurnished, pricePerNight } from '@/lib/mockData';
import logo from '@/assets/sapsap-logo.png';
import zoneDuBois from '@/assets/home/zone-du-bois.jpg';
import koulouba from '@/assets/home/koulouba.jpg';
import paspanga from '@/assets/home/paspanga.jpg';
import zogona from '@/assets/home/zogona.jpg';
import wayalghin from '@/assets/home/wayalghin.jpg';

const DESTINATIONS = [
  { name: 'Ouaga 2000', img: wayalghin },
  { name: 'Koulouba', img: koulouba },
  { name: 'Paspanga', img: paspanga },
  { name: 'Zogona', img: zogona },
  { name: 'Zone du Bois', img: zoneDuBois },
];
type HomeProperty = { id: string; title: string; type: string; price: number; quartier: string; city?: string; furnished?: boolean; currency?: string; images?: string[] };

export default function HomeMockup({ properties = [], onOpenFilters }: { properties?: HomeProperty[]; onOpenFilters?: () => void }) {
  const navigate = useNavigate();
  const { user, isOwner, loading } = useAuth();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [destinationIndex, setDestinationIndex] = useState(0);
  const placeholder = useHeroTypewriter(!focused && !query);
  const go = (value: string) => navigate(`/resultats?q=${encodeURIComponent(value.trim())}`);
  const destinations = [...DESTINATIONS.slice(destinationIndex), ...DESTINATIONS.slice(0, destinationIndex)];
  const floatingHouses = useMemo<FloatingHouse[]>(() => properties
    .filter(property => (property.furnished || isTypeFurnished(property.type)) && property.images?.some(Boolean))
    .slice(0, 18)
    .map(property => ({
      image: property.images!.find(Boolean)!,
      price: `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(pricePerNight(property.price))} ${property.currency || 'FCFA'} /nuit`,
      bubble: property.title,
      bubbleSub: [property.quartier, property.city].filter(Boolean).join(', '),
    })), [properties]);

  return (
    <div className="reference-home">
      <AIDescribeSheet open={aiOpen} onClose={() => setAiOpen(false)} />
      <div className="reference-desktop-hero">
        <header className="reference-header">
          <Button variant="ghost" className="reference-brand" onClick={() => navigate('/')} aria-label="SapSapHouse — accueil">
            <img src={logo} alt="" />
            <span><strong>SapSap<span>House</span></strong><small>Mon bien Immo en un clic</small></span>
          </Button>
          <nav aria-label="Navigation principale">
            <Button variant="ghost" disabled={loading} onClick={() => navigate(isOwner ? '/proprietaire/biens?new=1' : '/publier')}>{isOwner ? 'Publier un bien' : 'Devenir hôte'}</Button>
            <Button variant="ghost" onClick={() => go('')}>Nos logements</Button>
            <Button variant="ghost" asChild><a href="mailto:support@sapsaphouse.com">Aide</a></Button>
            {user ? (
              <>
                <NotificationBell />
                <AccountMenu />
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => navigate('/auth')}>Se connecter</Button>
                <Button variant="secondary" onClick={() => navigate('/auth?mode=signup')}>S’inscrire <ArrowRight /></Button>
              </>
            )}
          </nav>
        </header>
        <FloatingHousesHero houses={floatingHouses} theme="light" headerOffset={90} contentWidth={900}>
          <div className="reference-copy">
            <h1>Réservez des<br /><span>logements meublés</span><br />partout au Burkina.</h1>
            <p>Maisons, studios, appartements meublés<br />pour vos courts comme longs séjours.</p>
            <span className="reference-copy-rule" />
          </div>
          <form className="reference-search" onSubmit={e => { e.preventDefault(); go(query); }}>
            <MapPin className="reference-search-pin" />
            <div className="reference-search-field">
              <label htmlFor="home-destination">Où souhaitez-vous séjourner ?</label>
              <input id="home-destination" value={query} onChange={e => setQuery(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder={placeholder || 'Ex. Ouaga 2000, Bobo-Dioulasso, Manga…'} autoComplete="off" />
            </div>
            <Button variant="ghost" size="icon" type="button" aria-label="SapSap AI" title="SapSap AI" onClick={() => setAiOpen(true)} className="reference-filter"><Sparkles /></Button>
            <Button variant="ghost" size="icon" type="button" aria-label="Filtres" title="Filtres" onClick={onOpenFilters} className="reference-filter"><SlidersHorizontal /></Button>
            <Button variant="secondary" type="submit" size="icon" aria-label="Rechercher" className="reference-search-submit"><Search /></Button>
            <HeroSearchSuggestions furnishedOnly properties={properties} query={query} visible={focused && query.trim().length > 0} onPick={go} onSelectProperty={id => navigate(`/property/${id}`)} />
          </form>
        </FloatingHousesHero>
      </div>
      <section className="reference-destinations" aria-label="Demeures au Burkina Faso">
        <div className="reference-destination-heading">
          <div><h2><ArrowRight /> Explorez <span>nos demeures</span></h2><p>Des quartiers vivants, des logements uniques, de nouvelles idées de séjour.</p></div>
          <Button variant="ghost" onClick={() => go('')}>Voir plus <span className="reference-round-arrow"><ArrowRight /></span></Button>
        </div>
        <div className="reference-destination-row">
          <Button variant="outline" size="icon" className="reference-destination-prev" aria-label="Destinations précédentes" onClick={() => setDestinationIndex(i => (i + 4) % 5)}><ChevronLeft /></Button>
          {destinations.map((destination, index) => <Button variant="ghost" key={destination.name} className={`reference-destination destination-${index}`} onClick={() => go(destination.name)}>
            <img src={destination.img} alt={`Inspiration — ${destination.name}`} />
            <span className="reference-destination-caption"><strong>{destination.name}</strong></span><span className="reference-destination-arrow"><ArrowRight /></span>
          </Button>)}
          <Button variant="outline" size="icon" className="reference-destination-next" aria-label="Destinations suivantes" onClick={() => setDestinationIndex(i => (i + 1) % 5)}><ChevronRight /></Button>
        </div>
      </section>
    </div>
  );
}
