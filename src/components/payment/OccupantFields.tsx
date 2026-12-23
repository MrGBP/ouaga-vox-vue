import { ID_REMINDER, type Occupant } from '@/lib/occupant';

interface Props {
  forOther: boolean;
  occupant: Occupant;
  onForOther: (v: boolean) => void;
  onChange: (o: Occupant) => void;
}

const input = 'w-full px-3 py-2.5 rounded-lg border border-border text-sm bg-background';

/** « Qui va séjourner ? » — utilisé pendant la réservation et dans « Mes séjours ». */
export default function OccupantFields({ forOther, occupant, onForOther, onChange }: Props) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-foreground mb-2">Qui va séjourner ?</legend>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Qui va séjourner ?">
        {[{ v: false, label: 'Moi' }, { v: true, label: 'Une autre personne' }].map(o => (
          <button key={o.label} type="button" role="radio" aria-checked={forOther === o.v} onClick={() => onForOther(o.v)}
            className={`h-11 rounded-lg border text-sm font-semibold transition-colors ${forOther === o.v ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:bg-muted'}`}>
            {o.label}
          </button>
        ))}
      </div>
      {forOther && (
        <div className="space-y-2 pt-1">
          <input type="text" aria-label="Nom de la personne qui séjourne" placeholder="Nom de la personne qui séjourne *" className={input}
            value={occupant.name} onChange={e => onChange({ ...occupant, name: e.target.value.slice(0, 100) })} />
          <input type="tel" aria-label="Téléphone de la personne qui séjourne" placeholder="Son téléphone *" className={input}
            value={occupant.phone} onChange={e => onChange({ ...occupant, phone: e.target.value.slice(0, 30) })} />
          <input type="text" aria-label="Lien avec vous" placeholder="Lien avec vous (facultatif) : parent, ami, collègue…" className={input}
            value={occupant.relation ?? ''} onChange={e => onChange({ ...occupant, relation: e.target.value.slice(0, 60) })} />
          <p className="text-[11px] text-muted-foreground">Vous recevez les confirmations de paiement ; cette personne reçoit les informations d’arrivée. {ID_REMINDER}</p>
        </div>
      )}
    </fieldset>
  );
}
