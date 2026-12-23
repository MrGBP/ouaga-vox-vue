import { useEffect, useState, useMemo } from 'react';
import { publishedHeroSlides } from '@/lib/publishedHeroSlides';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import AIDescribeSheet from '@/components/AIDescribeSheet';
import { Button } from '@/components/ui/button';
import HeroSearchSuggestions, { useHeroTypewriter } from '@/components/HeroSearchSuggestions';
import NotificationBell from '@/components/NotificationBell';
import { useAuth } from '@/hooks/useAuth';
import AccountMenu from '@/components/AccountMenu';
import logo from '@/assets/sapsap-logo.png';
import livingRoom from '@/assets/home/reference-living-room.jpg';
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
const PREVIEW_SLIDES = [
  { name: 'Ouaga 2000', image: livingRoom },
  { name: 'Zone du Bois', image: zoneDuBois },
  { name: 'Koulouba', image: koulouba },
  { name: 'Zogona', image: zogona },
];
type HomeProperty = { id: string; title: string; type: string; price: number; quartier: string; city?: string; furnished?: boolean; currency?: string; images?: string[]; admin_status?: string; status?: string; available?: boolean };

export default function HomeMockup({ properties = [], onOpenFilters }: { properties?: HomeProperty[]; onOpenFilters?: () => void }) {
  const navigate = useNavigate();
  const { user, isOwner, loading } = useAuth();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [destinationIndex, setDestinationIndex] = useState(0);
  const placeholder = useHeroTypewriter(!focused && !query);
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const change = () => setDesktop(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const slides = useMemo(() => desktop ? publishedHeroSlides(properties) : PREVIEW_SLIDES, [desktop, properties]);
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setSlideIndex(i => (i + 1) % slides.length), 5000);
    return () => clearInterval(timer);
  }, [slides]);
  const current = slides[slideIndex % Math.max(1, slides.length)];
  const dotStart = desktop ? Math.max(0, Math.min(slideIndex % Math.max(1, slides.length) - 2, slides.length - 5)) : 0;
  useEffect(() => { slides.forEach(item => { const img = new Image(); img.src = item.image; img.decode?.().catch(() => {}); }); }, [slides]);
  const go = (value: string) => navigate(`/resultats?q=${encodeURIComponent(value.trim())}`);
  const destinations = [...DESTINATIONS.slice(destinationIndex), ...DESTINATIONS.slice(0, destinationIndex)];

  return (
    <div className="reference-home">
      <AIDescribeSheet open={aiOpen} onClose={() => setAiOpen(false)} />
      <section className="reference-hero">
        {slides.map((item, index) => (
          <img key={`bg-${item.image}-${index}`} src={item.image} alt={index === slideIndex % slides.length ? `${desktop ? 'Logement publié' : 'Inspiration meublée'} — ${item.name}` : ''} aria-hidden={index !== slideIndex % slides.length} decoding="async" className="reference-backdrop transition-opacity duration-1000 ease-in-out" style={{ opacity: index === slideIndex % slides.length ? 1 : 0 }} />
        ))}
        <div className="reference-fade" />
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
        <div className="reference-copy">
          <h1>Réservez des<br /><span>logements meublés</span><br />partout au Burkina.</h1>
          <p>Maisons, studios, appartements meublés<br />pour vos courts comme longs séjours.</p>
          <span className="reference-copy-rule" />
        </div>
        {current && <div className="reference-carousel" aria-label={desktop ? 'Photos de logements publiés' : 'Inspirations de logements meublés'}>
          {[2, 3, 1].map((offset, index) => {
            const item = slides[(slideIndex + offset) % slides.length];
            return desktop ? <div key={index} className={`reference-fan fan-${index} overflow-hidden`}><img src={item.image} alt={`Logement publié — ${item.name}`} className="h-full w-full object-cover" /><span className="absolute inset-x-0 bottom-0 bg-foreground/60 px-2 py-2 text-[10px] text-primary-foreground">{item.name}</span></div> : <img key={index} src={item.image} alt="Inspiration de logement meublé" className={`reference-fan fan-${index}`} />;
          })}
          <Button variant="ghost" onClick={() => desktop && 'propertyId' in current ? navigate(`/property/${current.propertyId}`) : go(current.name)} className="reference-main-slide">
            {slides.map((item, index) => (
              <img key={`main-${item.image}-${index}`} src={item.image} alt={index === slideIndex % slides.length ? `${desktop ? 'Logement publié' : 'Inspiration meublée'} — ${item.name}` : ''} aria-hidden={index !== slideIndex % slides.length} decoding="async" className="transition-opacity duration-700 ease-in-out" style={{ opacity: index === slideIndex % slides.length ? 1 : 0 }} />
            ))}
            <span className="reference-slide-label"><MapPin /><span><strong className={desktop ? 'whitespace-normal leading-tight' : ''}>{current.name}</strong></span><span className="reference-round-arrow"><ArrowRight /></span></span>
          </Button>
          <div className="reference-slide-controls">
            <div className="reference-dots">{slides.map((item, index) => (!desktop || (index >= dotStart && index < dotStart + 5)) && <Button key={`${item.name}-${index}`} variant="ghost" aria-label={`Inspiration ${index + 1}`} aria-pressed={slideIndex % slides.length === index} onClick={() => setSlideIndex(index)} className={slideIndex % slides.length === index ? 'is-selected' : ''} />)}</div>
            <Button variant="ghost" size="icon" aria-label="Inspiration suivante" onClick={() => setSlideIndex(i => (i + 1) % slides.length)}><ChevronRight /></Button>
          </div>
        </div>}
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
      </section>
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
