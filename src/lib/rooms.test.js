import { describe, expect, it } from 'bun:test';
import { suggestedEntirePrice, roomFeatures, rowToRoom, validateRoom, duplicateName, roomSummary } from './rooms.ts';

describe('location par chambre', () => {
  it('propose la somme des chambres comme prix du logement entier', () => {
    expect(suggestedEntirePrice([{ price: 10000 }, { price: 12500 }, { price: 7500 }])).toBe(30000);
    expect(suggestedEntirePrice([])).toBe(0);
  });
  it('reprend les espaces communs du logement et ne garde que les réglages propres à la chambre', () => {
    const f = roomFeatures({ has_kitchen: true, __room_shared: ['salon'], __home_type: 'villa', __rent_mode: 'nuit' },
      { name: 'A', bed: 'grand', bathroom: 'privative', cooling: 'les_deux', price: 9000 });
    expect(f.has_kitchen).toBe(true);
    expect(f.__room_shared).toBeUndefined();
    expect(f.__home_type).toBeUndefined();
    expect(f).toMatchObject({ has_ac: true, __room_bed: 'grand', __room_bathroom: 'privative', __room_private: ['clim', 'ventilateur'] });
    expect(roomFeatures({}, { name: 'B', bed: 'simple', bathroom: 'partagee', cooling: 'ventilateur', price: 1 }).has_ac).toBe(false);
  });
  it('relit une chambre enregistrée', () => {
    const r = rowToRoom({ id: '1', title: 'Chambre bleue', price: '8000', ref_code: 'BN-1024-A', admin_status: 'pending', features: { __room_bed: 'simple', __room_bathroom: 'privative', __room_private: ['clim'] } });
    expect(r).toMatchObject({ name: 'Chambre bleue', price: 8000, bed: 'simple', bathroom: 'privative', cooling: 'clim', ref_code: 'BN-1024-A' });
    expect(roomSummary(r)).toBe('Lit simple · Salle de bain privée · Climatisation');
  });
  it('exige un nom et un prix', () => {
    expect(validateRoom({ name: '', bed: 'double', bathroom: 'partagee', cooling: 'clim', price: 5000 })).toMatch(/nom/);
    expect(validateRoom({ name: 'Chambre 1', bed: 'double', bathroom: 'partagee', cooling: 'clim', price: 0 })).toMatch(/prix/);
    expect(validateRoom({ name: 'Chambre 1', bed: 'double', bathroom: 'partagee', cooling: 'clim', price: 5000 })).toBeNull();
  });
  it('nomme la copie sans dépasser 40 caractères', () => {
    expect(duplicateName('Chambre bleue')).toBe('Chambre bleue (copie)');
    expect(duplicateName('x'.repeat(40)).length).toBeLessThanOrEqual(40);
  });
});
