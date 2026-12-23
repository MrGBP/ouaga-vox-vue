import { describe, it, expect, mock } from 'bun:test';
mock.module('@/integrations/supabase/client', () => ({ supabase: {} }));
const { findUnlistedQuartiers, formPoiType } = await import('./officialPlaces.ts');

describe('quartiers saisis hors liste officielle', () => {
  const official = [{ country_code: 'BF', city: 'Ouagadougou', quartier: 'Zogona' }];
  it('ne signale pas un quartier officiel, quelle que soit la casse', () => {
    expect(findUnlistedQuartiers([{ country_code: 'BF', city: 'ouagadougou', quartier: ' zogona ', latitude: 12.3, longitude: -1.5 }], official)).toEqual([]);
  });
  it('regroupe les annonces d’un même quartier « Autre » et les compte', () => {
    const rows = [
      { country_code: 'BF', city: 'Ouagadougou', quartier: 'Bassinko', latitude: 12.4, longitude: -1.6 },
      { country_code: 'BF', city: 'Ouagadougou', quartier: 'bassinko', latitude: 12.41, longitude: -1.61 },
      { country_code: 'BF', city: 'Bobo-Dioulasso', quartier: 'Zogona', latitude: 11.1, longitude: -4.3 },
    ];
    const out = findUnlistedQuartiers(rows, official);
    expect(out.map(o => [o.city, o.quartier, o.listings])).toEqual([['Ouagadougou', 'Bassinko', 2], ['Bobo-Dioulasso', 'Zogona', 1]]);
  });
});

describe('catégories des lieux officiels', () => {
  it('convertit les anciennes catégories vers celles du formulaire', () => {
    expect(formPoiType('marche')).toBe('market');
    expect(formPoiType('transport')).toBe('transport');
    expect(formPoiType('autre')).toBe(null);
  });
});
