import { describe, expect, it } from 'bun:test';
import { validateHostProfile, rulesSummary, splitByCustomRules, statusCounts, validatePackage } from './hostService.ts';

describe('profil hôte', () => {
  const base = { momo_operator: 'orange', momo_number: '70 12 34 56', default_min_nights: 2, house_rules: null };
  it('contrôle le numéro Mobile Money et le minimum de nuits', () => {
    expect(validateHostProfile(base)).toBeNull();
    expect(validateHostProfile({ ...base, momo_number: '7012' })).toMatch(/8 chiffres/);
    expect(validateHostProfile({ ...base, momo_operator: null })).toMatch(/opérateur/);
    expect(validateHostProfile({ ...base, momo_number: '', momo_operator: null })).toBeNull();
    expect(validateHostProfile({ ...base, default_min_nights: 0 })).toMatch(/minimum/);
  });
  it('résume les règles et ne mentionne le minimum que s’il dépasse une nuit', () => {
    expect(rulesSummary({ min_nights: 1, check_in_time: '14:00', check_out_time: '11:00' })).toBe('Arrivée dès 14:00 · départ avant 11:00');
    expect(rulesSummary({ min_nights: 3, check_in_time: '15:00', check_out_time: '10:00' })).toBe('Séjour minimum : 3 nuits · arrivée dès 15:00 · départ avant 10:00');
  });
  it('n’applique les règles par défaut qu’aux biens sans règles propres', () => {
    const { concerned, excluded } = splitByCustomRules([{ id: 'a' }, { id: 'b' }, { id: 'c' }], ['b']);
    expect(concerned.map(p => p.id)).toEqual(['a', 'c']);
    expect(excluded.map(p => p.id)).toEqual(['b']);
  });
  it('compte les biens par statut', () => {
    const counts = statusCounts([{ admin_status: 'published' }, { admin_status: 'published' }, { admin_status: 'pending' }, { admin_status: 'inactive' }]);
    expect(Object.fromEntries(counts.map(c => [c.key, c.count]))).toEqual({ published: 2, pending: 1, rejected: 0, paused: 0, inactive: 1 });
  });
  it('contrôle un forfait à l’heure', () => {
    expect(validatePackage(4, 10000)).toBeNull();
    expect(validatePackage(24, 10000)).toMatch(/1 et 23/);
    expect(validatePackage(4, 0)).toMatch(/prix/);
  });
});
