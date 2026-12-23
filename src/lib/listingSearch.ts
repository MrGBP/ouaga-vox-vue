// Staff search over listings: by short reference (#BN-1024, bn1024, 1024), title, neighbourhood or address.
export interface SearchableListing { ref_code?: string | null; title?: string | null; quartier?: string | null; address?: string | null }

const norm = (s?: string | null) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const compactRef = (s: string) => s.replace(/[#\s-]/g, '');

export function matchesListingSearch(item: SearchableListing, query: string): boolean {
  const q = norm(query);
  if (!q) return true;
  const ref = compactRef(norm(item.ref_code));
  const refQuery = compactRef(q);
  if (ref && refQuery && ref.includes(refQuery)) return true;
  return [item.title, item.quartier, item.address].some(v => norm(v).includes(q));
}
