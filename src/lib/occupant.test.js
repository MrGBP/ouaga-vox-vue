import { describe, it, expect, mock } from 'bun:test';
mock.module('@/integrations/supabase/client', () => ({ supabase: {} }));
const { validateOccupant, canChangeOccupant } = await import('./occupant.ts');

describe('booking for someone else', () => {
  it('requires the name and phone of the person staying', () => {
    expect(validateOccupant({ name: '', phone: '70000000' })).not.toBe(null);
    expect(validateOccupant({ name: 'Awa Ouédraogo', phone: '7000' })).not.toBe(null);
    expect(validateOccupant({ name: 'Awa Ouédraogo', phone: '+226 70 00 00 00' })).toBe(null);
  });
  it('lets the payer change the person staying until the day before arrival', () => {
    const stay = { status: 'confirmed', check_in: '2027-03-10' };
    expect(canChangeOccupant(stay, '2027-03-09')).toBe(true);
    expect(canChangeOccupant(stay, '2027-03-10')).toBe(false);
    expect(canChangeOccupant(stay, '2027-03-11')).toBe(false);
  });
  it('never allows a change on a cancelled, refused or expired booking', () => {
    for (const status of ['cancelled', 'refused', 'expired'])
      expect(canChangeOccupant({ status, check_in: '2027-03-10' }, '2027-03-01')).toBe(false);
  });
});
