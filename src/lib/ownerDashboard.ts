// Calculs du tableau de bord propriétaire : ce qui demande une action, les arrivées à venir, le mois en cours.
type Stay = { id: string; status: string; check_in: string; check_out: string; nights: number; total_price: number };
type Prop = { id: string; admin_status: string; last_correction_note?: string | null };

export interface TodoItem { key: string; label: string; to: string }

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** « À faire » : dans l'ordre d'urgence, uniquement ce qui attend une action du propriétaire. */
export function ownerTodo(input: { props: Prop[]; stays: Stay[]; unreadMessages: number; momoMissing: boolean }): TodoItem[] {
  const out: TodoItem[] = [];
  const toDecide = input.stays.filter(s => s.status === 'paid_awaiting_owner').length;
  if (toDecide) out.push({ key: 'stays', label: `${plural(toDecide, 'réservation payée attend', 'réservations payées attendent')} votre réponse`, to: '/proprietaire/reservations' });
  const refused = input.props.filter(p => p.admin_status === 'rejected').length;
  if (refused) out.push({ key: 'refused', label: `${plural(refused, 'bien refusé', 'biens refusés')} à corriger`, to: '/proprietaire/biens' });
  const drafts = input.props.filter(p => p.admin_status === 'inactive').length;
  if (drafts) out.push({ key: 'drafts', label: `${plural(drafts, 'brouillon', 'brouillons')} à soumettre`, to: '/proprietaire/biens' });
  if (input.unreadMessages) out.push({ key: 'messages', label: `${plural(input.unreadMessages, 'message non lu', 'messages non lus')}`, to: '/proprietaire/messages' });
  if (input.momoMissing && input.props.length) out.push({ key: 'momo', label: 'Ajoutez votre numéro Mobile Money dans votre profil hôte', to: '/proprietaire/profil' });
  return out;
}

/** Arrivées confirmées à partir d'aujourd'hui, les plus proches d'abord. */
export function upcomingArrivals<T extends Stay>(stays: T[], today: string, limit = 5): T[] {
  return stays.filter(s => s.status === 'confirmed' && s.check_in >= today).sort((a, b) => a.check_in.localeCompare(b.check_in)).slice(0, limit);
}

/** Séjours confirmés dont l'arrivée tombe dans le mois de `today` (AAAA-MM-JJ). */
export function monthSummary(stays: Stay[], today: string) {
  const month = today.slice(0, 7);
  const mine = stays.filter(s => s.status === 'confirmed' && s.check_in.slice(0, 7) === month);
  return { stays: mine.length, nights: mine.reduce((n, s) => n + (Number(s.nights) || 0), 0), amount: mine.reduce((n, s) => n + (Number(s.total_price) || 0), 0) };
}
