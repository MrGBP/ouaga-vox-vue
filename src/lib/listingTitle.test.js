import { describe, it, expect } from 'bun:test';
import { listingTitle, listingPlace, listingShortName, listingShareUrl, normalizeRefCode } from './listingTitle.ts';

describe('listing title', () => {
  it('is built from type, bedrooms and neighbourhood', () => {
    expect(listingTitle({ type: 'maison_villa_meublee', bedrooms: 3, quartier: 'Koulouba' })).toBe('Villa meublée · 3 chambres · Koulouba');
    expect(listingTitle({ type: 'studio_meuble', bedrooms: 1, quartier: 'Zogona' })).toBe('Studio meublé · 1 chambre · Zogona');
  });
  it('leaves out the bedroom count for a single room or when unknown', () => {
    expect(listingTitle({ type: 'chambre_meublee', bedrooms: 1, quartier: 'Tampouy' })).toBe('Chambre meublée · Tampouy');
    expect(listingTitle({ type: 'appartement_meuble', bedrooms: null, quartier: 'Ouaga 2000' })).toBe('Appartement meublé · Ouaga 2000');
  });
  it('shows neighbourhood then city', () => {
    expect(listingPlace({ quartier: 'Koulouba', city: 'Ouagadougou' })).toBe('Koulouba, Ouagadougou');
    expect(listingPlace({ quartier: 'Koulouba' })).toBe('Koulouba');
  });
  it('keeps the owner short name only when it differs from the generated title', () => {
    const p = { type: 'maison_villa_meublee', bedrooms: 3, quartier: 'Koulouba' };
    expect(listingShortName({ ...p, title: 'Villa meublée · 3 chambres · Koulouba' })).toBe(null);
    expect(listingShortName({ ...p, title: 'Villa des Manguiers' })).toBe('Villa des Manguiers');
  });
  it('shares a short link from the reference', () => {
    expect(listingShareUrl({ id: 'abc', ref_code: 'BN-1024' }, 'https://sapsaphouse.com')).toBe('https://sapsaphouse.com/b/BN-1024');
    expect(listingShareUrl({ id: 'abc' }, 'https://sapsaphouse.com')).toBe('https://sapsaphouse.com/bien/abc');
  });
  it('recognises a reference however it is typed', () => {
    expect(normalizeRefCode('bn-1024')).toBe('BN-1024');
    expect(normalizeRefCode('#BN1024')).toBe('BN-1024');
    expect(normalizeRefCode('hello')).toBe(null);
  });
  it('nomme une chambre d’après son logement et accepte sa référence', () => {
    expect(listingTitle({ parent_id: 'x', home_type: 'maison_villa_meublee', home_bedrooms: 3, type: 'chambre_meublee', quartier: 'Koulouba' })).toBe('Chambre dans une maison de 3 chambres · Koulouba');
    expect(listingTitle({ parent_id: 'x', home_type: 'appartement_meuble', home_bedrooms: 2, quartier: 'Zogona' })).toBe('Chambre dans un appartement de 2 chambres · Zogona');
    expect(normalizeRefCode('bn-1024-a')).toBe('BN-1024-A');
    expect(normalizeRefCode('#BN1024B')).toBe('BN-1024-B');
  });
});
