// Réserver pour un proche : la personne qui paie et celle qui séjourne peuvent être différentes.
// La règle (modifiable jusqu'à la veille de l'arrivée) est appliquée par set_reservation_occupant ;
// ces aides ne servent qu'à l'affichage et au contrôle de saisie.
import { supabase } from '@/integrations/supabase/client';

export interface Occupant { name: string; phone: string; relation?: string }

export const ID_REMINDER = 'La personne qui séjourne devra présenter une pièce d’identité à son arrivée.';

export function validateOccupant(o: Occupant): string | null {
  const name = o.name.trim();
  if (name.length < 2 || name.length > 100) return 'Indiquez le nom de la personne qui séjourne.';
  if (o.phone.replace(/\D/g, '').length < 8 || o.phone.trim().length > 30) return 'Indiquez le téléphone de la personne qui séjourne.';
  return null;
}

/** Modifiable tant que la réservation est active et jusqu'à la veille de l'arrivée (date locale AAAA-MM-JJ). */
export function canChangeOccupant(stay: { status: string; check_in: string }, today: string): boolean {
  return !['refused', 'expired', 'cancelled'].includes(stay.status) && today < stay.check_in;
}

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** null = la personne qui a réservé séjourne elle-même. */
export async function setReservationOccupant(reservationId: string, occupant: Occupant | null) {
  const { error } = await (supabase as any).rpc('set_reservation_occupant', {
    _id: reservationId,
    _name: occupant?.name.trim() ?? null,
    _phone: occupant?.phone.trim() ?? null,
    _relation: occupant?.relation?.trim() || null,
  });
  if (error) throw new Error(error.message);
}
