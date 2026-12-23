import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, Clock, Home } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { getPublicPackages, getStayRules, rulesSummary, type HourlyPackage, type StayRules } from '@/lib/hostService';
import { fetchPublicHome, fetchPublicRooms, roomSummary, type Room } from '@/lib/rooms';
import HourlyBookingDialog from './HourlyBookingDialog';

interface Props { property: { id: string; title: string; parent_id?: string | null } }

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);
const isUuid = (v: string) => /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);

/** Fiche publique : chambres ou logement entier, règles de séjour et forfaits à l'heure du bien. */
export default function StayInfoBlock({ property }: Props) {
  const { requireAuth } = useAuth();
  const [rules, setRules] = useState<StayRules | null>(null);
  const [packages, setPackages] = useState<HourlyPackage[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [home, setHome] = useState<{ id: string; price: number } | null>(null);
  const [booking, setBooking] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setRules(null); setPackages([]); setRooms([]); setHome(null);
    if (!isUuid(property.id)) return;
    getStayRules(property.id).then(r => alive && setRules(r));
    getPublicPackages(property.id).then(p => alive && setPackages(p));
    if (property.parent_id) fetchPublicHome(property.parent_id).then(h => alive && setHome(h));
    else fetchPublicRooms(property.id).then(r => alive && setRooms(r));
    return () => { alive = false; };
  }, [property.id, property.parent_id]);

  if (!rules && !packages.length && !rooms.length && !home) return null;

  return (
    <div className="space-y-4">
      {rooms.length > 0 && (
        <section aria-label="Chambres de ce logement">
          <h4 className="mb-2 text-sm font-semibold text-foreground flex items-center gap-1.5"><BedDouble className="h-4 w-4 text-primary" /> Aussi disponible par chambre</h4>
          <ul className="space-y-2">
            {rooms.map(r => (
              <li key={r.id}>
                <Link to={`/property/${r.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground break-words">{r.name}</span>
                    <span className="block text-xs text-muted-foreground">{roomSummary(r)}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-primary">{fmt(r.price)} FCFA / nuit</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {home && (
        <Link to={`/property/${home.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 hover:bg-muted">
          <span className="flex items-center gap-2 text-sm font-semibold text-foreground"><Home className="h-4 w-4 text-primary" /> Voir le logement entier</span>
          <span className="shrink-0 text-sm font-bold text-primary">{fmt(home.price)} FCFA / nuit</span>
        </Link>
      )}

      {rules && (
        <section aria-label="Règles du séjour">
          <h4 className="mb-1 text-sm font-semibold text-foreground">Règles du séjour</h4>
          <p className="text-sm text-muted-foreground">{rulesSummary(rules)}</p>
          {rules.house_rules && <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">{rules.house_rules}</p>}
        </section>
      )}

      {packages.length > 0 && (
        <section aria-label="Forfaits à l'heure">
          <h4 className="mb-2 text-sm font-semibold text-foreground flex items-center gap-1.5"><Clock className="h-4 w-4 text-primary" /> Forfaits à l'heure</h4>
          <ul className="flex flex-wrap gap-2">
            {packages.map(k => (
              <li key={k.id}>
                <button type="button" onClick={() => requireAuth('réserver ce forfait', () => setBooking(k.id))}
                  className="rounded-xl border border-border px-3 py-2 text-left hover:border-primary hover:bg-primary/5">
                  <span className="block text-sm font-semibold text-foreground">{k.hours} h — {fmt(k.price)} FCFA</span>
                  <span className="block text-xs text-primary font-medium">Réserver ce forfait</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {booking && <HourlyBookingDialog propertyTitle={property.title} packages={packages} initialId={booking} onClose={() => setBooking(null)} />}
    </div>
  );
}
