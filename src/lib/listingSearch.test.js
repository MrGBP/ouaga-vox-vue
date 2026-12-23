import { describe, it, expect } from 'bun:test';
import { matchesListingSearch } from './listingSearch.ts';

const villa = { ref_code: 'BN-1024', title: 'Villa meublée à Zogona', quartier: 'Zogona', address: 'Rue 12' };
const studio = { ref_code: 'BN-1101', title: 'Studio cosy', quartier: 'Ouaga 2000', address: '' };

describe('recherche d’un bien par référence', () => {
  it('trouve le bien avec #BN-1024, bn-1024, BN1024 ou 1024', () => {
    for (const q of ['#BN-1024', 'bn-1024', 'BN1024', ' 1024 ']) {
      expect(matchesListingSearch(villa, q)).toBe(true);
      expect(matchesListingSearch(studio, q)).toBe(false);
    }
  });
  it('cherche aussi dans le titre et le quartier, sans tenir compte des accents', () => {
    expect(matchesListingSearch(villa, 'meublee')).toBe(true);
    expect(matchesListingSearch(studio, 'ouaga')).toBe(true);
    expect(matchesListingSearch(studio, 'zogona')).toBe(false);
  });
  it('affiche tout quand la recherche est vide', () => {
    expect(matchesListingSearch(studio, '  ')).toBe(true);
  });
});
