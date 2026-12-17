import { describe, it, expect } from 'bun:test';
import { nightlyPrice, monthlyEquivalent, priceWithUnit, storedPriceUnit } from './pricing.ts';

describe('prix à la nuitée', () => {
  it('un prix saisi par nuit est affiché tel quel, sans conversion', () => {
    expect(nightlyPrice({ price: 25000, features: { __rent_mode: 'nuit' } })).toBe(25000);
    expect(nightlyPrice({ price: 17500, price_unit: 'nuit' })).toBe(17500);
    expect(nightlyPrice({ price: 12300, __rent_mode: 'nuit' })).toBe(12300);
  });
  it('un ancien prix mensuel reste converti (mois ÷ 30, arrondi à 500)', () => {
    expect(nightlyPrice({ price: 300000 })).toBe(10000);
    expect(nightlyPrice({ price: 300000, features: { __rent_mode: 'mois' } })).toBe(10000);
  });
  it('les filtres comparent un montant mensuel dans les deux cas', () => {
    expect(monthlyEquivalent({ price: 25000, price_unit: 'nuit' })).toBe(750000);
    expect(monthlyEquivalent({ price: 300000 })).toBe(300000);
  });
  it("l'unité accompagne toujours le prix côté gestion", () => {
    expect(priceWithUnit({ price: 25000, price_unit: 'nuit' })).toMatch(/25.000 FCFA \/ nuit/);
    expect(storedPriceUnit({ price: 1, features: ['wifi'] })).toBeUndefined();
  });
});
