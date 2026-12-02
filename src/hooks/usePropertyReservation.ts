import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { track } from '@/lib/analytics';

/** Every property booking entry uses the same authenticated mobile flow. */
export function usePropertyReservation(propertyId?: string) {
  const [showReservation, setShowReservation] = useState(false);
  const { requireAuth } = useAuth();
  const openReservation = () => {
    track('reservation_started', { property_id: propertyId });
    requireAuth('réserver ce bien', () => setShowReservation(true));
  };
  return { showReservation, openReservation, closeReservation: () => setShowReservation(false), setShowReservation };
}