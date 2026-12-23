import { useQuery } from '@tanstack/react-query';
import { listOfficialQuartiers } from '@/lib/officialPlaces';
import { cardTitle, cardPlace, type CardSource } from '@/lib/cardText';

/** Shared official short names, without altering detail titles or search values. */
export function useCardText() {
  const { data = [] } = useQuery({ queryKey: ['official-quartiers'], queryFn: listOfficialQuartiers, staleTime: 60_000 });
  return { title: cardTitle, place: (p: CardSource) => cardPlace(p, data) };
}