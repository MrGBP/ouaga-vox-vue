import { useEffect, useState } from 'react';
import { BedDouble } from 'lucide-react';
import RefBadge from '@/components/RefBadge';
import { RENTAL_MODES, fetchRooms, roomSummary, type Room } from '@/lib/rooms';
import { getStayRules, listOwnerPackages, rulesSummary, type HourlyPackage, type StayRules } from '@/lib/hostService';

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

/** Examen d'un bien : mode de location, chambres validées avec lui, règles du séjour et forfaits à l'heure. */
export default function ReviewRoomsSection({ property }: { property: { id: string; rental_mode?: string } }) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [packages, setPackages] = useState<HourlyPackage[]>([]);
  const [rules, setRules] = useState<StayRules | null>(null);

  useEffect(() => {
    let alive = true;
    fetchRooms(property.id).then(r => alive && setRooms(r)).catch(() => undefined);
    listOwnerPackages(property.id).then(p => alive && setPackages(p)).catch(() => undefined);
    getStayRules(property.id).then(r => alive && setRules(r));
    return () => { alive = false; };
  }, [property.id]);

  const mode = RENTAL_MODES.find(m => m.value === (property.rental_mode ?? 'entire'));

  return (
    <section>
      <h4 className="text-xs font-bold uppercase text-muted-foreground mb-1.5 flex items-center gap-1"><BedDouble size={12} /> Location et règles</h4>
      <p className="text-sm text-foreground">Mode de location : <strong>{mode?.label}</strong></p>
      {rules && <p className="text-xs text-muted-foreground">{rulesSummary(rules)}</p>}
      {rules?.house_rules && <p className="mt-1 whitespace-pre-line break-words rounded-lg bg-muted p-2 text-xs text-foreground">{rules.house_rules}</p>}
      {property.rental_mode !== 'entire' && (
        rooms.length === 0
          ? <p className="mt-2 text-xs font-semibold text-destructive">Aucune chambre ajoutée : ce bien ne peut pas être publié.</p>
          : (
            <ul className="mt-2 space-y-1.5">
              {rooms.map(r => (
                <li key={r.id} className="rounded-lg border border-border p-2">
                  <p className="text-sm font-semibold text-foreground break-words">{r.name} <RefBadge refCode={r.ref_code} /> · {fmt(r.price)} FCFA / nuit</p>
                  <p className="text-xs text-muted-foreground">{roomSummary(r)}</p>
                  {r.images.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {r.images.map(src => <a key={src} href={src} target="_blank" rel="noreferrer"><img src={src} alt={`Photo de ${r.name}`} className="h-14 w-14 rounded object-cover" /></a>)}
                    </div>
                  ) : <p className="text-xs text-muted-foreground">Aucune photo.</p>}
                </li>
              ))}
            </ul>
          )
      )}
      {packages.length > 0 && (
        <p className="mt-2 text-xs text-foreground">Forfaits à l'heure : {packages.map(k => `${k.hours} h — ${fmt(k.price)} FCFA${k.active ? '' : ' (retiré)'}`).join(' · ')}</p>
      )}
    </section>
  );
}
