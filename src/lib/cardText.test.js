import { describe, it, expect } from 'bun:test';
import { cardTitle, cardPlace } from './cardText.ts';

describe('shared card text', () => {
  it('uses abbreviated type, bedrooms and known bathrooms without furnished wording', () => {
    expect(cardTitle({ type: 'appartement_meuble', bedrooms: 2, bathrooms: 1 })).toBe('Appart · 2 ch · 1 sdb');
    expect(cardTitle({ type: 'maison', bedrooms: 3, bathrooms: 2 })).toBe('Maison · 3 ch · 2 sdb');
    expect(cardTitle({ type: 'studio_meuble', bedrooms: 1, bathrooms: 1 })).toBe('Studio · 1 sdb');
  });
  it('omits unknown bathrooms and keeps rooms distinct', () => {
    expect(cardTitle({ type: 'maison', bedrooms: 3, bathrooms: null })).toBe('Maison · 3 ch');
    expect(cardTitle({ type: 'chambre_meublee', bedrooms: 1 })).toBe('Chambre');
  });
  const p = { country_code: 'BF', city: 'Ouagadougou', quartier: 'Ouaga 2000' };
  it('uses only entered place short names', () => {
    expect(cardPlace(p, [{ ...p, city_short_name: 'Ouaga', quartier_short_name: '' }])).toBe('Ouaga 2000 · Ouaga');
    expect(cardPlace(p, [{ ...p, city_short_name: 'Ouaga', quartier_short_name: 'O2000' }])).toBe('O2000 · Ouaga');
  });
  it('falls back to full names, without borrowing from another city or country', () => {
    expect(cardPlace(p)).toBe('Ouaga 2000 · Ouagadougou');
    expect(cardPlace(p, [{ ...p, country_code: 'GH', city_short_name: 'Other' }])).toBe('Ouaga 2000 · Ouagadougou');
  });
});