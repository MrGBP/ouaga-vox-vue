import { Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

/** Search text shared through the `q` URL parameter, so a searched reference can be linked or reloaded. */
export function useListingSearch(): [string, (value: string) => void] {
  const [params, setParams] = useSearchParams();
  const value = params.get('q') ?? '';
  const set = (next: string) => setParams(prev => {
    const p = new URLSearchParams(prev);
    if (next) p.set('q', next); else p.delete('q');
    return p;
  }, { replace: true });
  return [value, set];
}

export default function ListingSearchInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search" value={value} onChange={e => onChange(e.target.value)}
        aria-label="Rechercher un bien" placeholder="Référence (#BN-1024), titre ou quartier"
        className="w-full h-9 pl-8 pr-8 rounded-lg border border-border bg-card text-xs outline-none focus:border-primary"
      />
      {value && (
        <button type="button" aria-label="Effacer la recherche" onClick={() => onChange('')}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-muted text-muted-foreground"><X size={13} /></button>
      )}
    </div>
  );
}
