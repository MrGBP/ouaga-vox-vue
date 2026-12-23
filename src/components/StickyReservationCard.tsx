import { Link } from 'react-router-dom';
import { nightlyPrice, monthlyEquivalent } from '@/lib/pricing';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isTypeFurnished } from '@/lib/mockData';
import ReservationFlow from './ReservationFlow';
import { getRentMode } from '@/lib/typeHelpers';
import { usePropertyReservation } from '@/hooks/usePropertyReservation';

interface Props {
  property: any;
}

/**
 * Sticky reservation card (Airbnb/Booking-style) — desktop right-rail.
 * Fitts's Law : CTA gros et toujours visible pendant le scroll.
 * Progressive disclosure : contact rapide + résa au clic.
 */
const StickyReservationCard = ({ property }: Props) => {
  const { showReservation, openReservation, closeReservation } = usePropertyReservation(property.id);
  const furnished = isTypeFurnished(property.type) || !!property.furnished;
  const nightly = nightlyPrice(property);
  const currency = property.currency || 'FCFA';
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

  return (
    <>
      <motion.aside
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="sticky top-24 bg-card rounded-2xl border border-border shadow-elevation-2 p-6 w-full max-w-sm"
      >
        {/* Prix */}
        <div className="flex items-baseline gap-2 mb-1">
          <span className="font-display text-3xl font-bold text-foreground">
            {fmt(nightly || property.price)}
          </span>
          <span className="text-sm text-muted-foreground">{currency}</span>
          <span className="text-sm text-muted-foreground">/ {nightly ? 'nuit' : 'mois'}</span>
        </div>
        {nightly && (
          <p className="text-xs text-muted-foreground mb-4">
            Estimation sur 30 nuits : {fmt(nightly * 30)} {currency} / mois
          </p>
        )}
        {!nightly && <div className="h-4" />}

        {/* CTA principal */}
        <Button
          onClick={openReservation}
          className="w-full h-12 text-sm font-semibold rounded-xl bg-secondary hover:bg-secondary/90 text-secondary-foreground shadow-elevation-1 hover:shadow-elevation-2 transition-all"
        >
          <Calendar className="h-4 w-4 mr-2" />
          {furnished ? `Réserver · ${fmt(nightly ?? property.price)} ${currency}/${nightly !== null ? 'nuit' : 'mois'}` : 'Faire une demande'}
        </Button>
        <p className="mt-3 text-center text-xs text-muted-foreground"><Link to="/remboursement-annulation" className="underline hover:text-foreground">Remboursement et annulation</Link></p>

      </motion.aside>

      <AnimatePresence>
        {showReservation && <ReservationFlow property={property} onClose={closeReservation} />}
      </AnimatePresence>
    </>
  );
};

export default StickyReservationCard;
