import { describe, it, expect } from 'bun:test';
import { withFurnishedDefaults } from './furnishedDefaults.ts';
import { pickNearbyPois, pickWithOfficial } from './poiAutofill.ts';

describe('équipements de base du meublé', () => {
  it('coche climatisation, ventilateur, cuisine équipée et frigo sans retirer les autres', () => {
    const f = withFurnishedDefaults(['wifi', 'frigo']);
    for (const k of ['wifi', 'meuble', 'climatisation', 'ventilateur', 'cuisine_equipee', 'frigo']) expect(f).toContain(k);
    expect(f.filter(k => k === 'frigo').length).toBe(1);
  });
});

describe('lieux proches pré-remplis', () => {
  const at = (id, type, dLat) => ({ id, name: id, type, latitude: 12.37 + dLat, longitude: -1.52 });
  it('garde le lieu le plus proche de chaque catégorie, transports et commerces en premier', () => {
    const picked = pickNearbyPois([
      at('resto', 'restaurant', 0.001), at('pharma-loin', 'pharmacy', 0.006), at('pharma', 'pharmacy', 0.002),
      at('gare', 'transport', 0.004), at('marche', 'market', 0.003), at('hors-zone', 'bank', 0.05),
    ], 12.37, -1.52);
    expect(picked.map(p => p.id)).toEqual(['gare', 'marche', 'pharma', 'resto']);
  });
  it('préfère le lieu officiel, même plus éloigné, et complète avec les autres catégories', () => {
    const picked = pickWithOfficial(
      [at('gare-officielle', 'transport', 0.005)],
      [at('arret-proche', 'transport', 0.001), at('pharma', 'pharmacy', 0.002)], 12.37, -1.52);
    expect(picked.map(p => p.id)).toEqual(['gare-officielle', 'pharma']);
  });
});
