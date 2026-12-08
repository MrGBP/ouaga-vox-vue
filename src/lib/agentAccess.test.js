import { describe, it, expect } from 'bun:test';
import { canAgentDelete } from './agentAccess.ts';
import { accountNavigation } from './accountNavigation.ts';

describe('collaborator deletion window', () => {
  const now = new Date('2026-12-08T16:00:00Z');
  it('allows deleting a listing posted less than 24 hours ago', () => {
    expect(canAgentDelete('2026-12-07T16:00:01Z', now)).toBe(true);
  });
  it('refuses deleting a listing posted 24 hours ago or more', () => {
    expect(canAgentDelete('2026-12-07T16:00:00Z', now)).toBe(false);
    expect(canAgentDelete('2026-11-01T10:00:00Z', now)).toBe(false);
  });
});
describe('collaborator navigation', () => {
  it('offers only their listings and the validation queue', () => {
    expect(accountNavigation(false, false, true).map(i => i.path)).toEqual([
      '/mon-compte', '/mon-compte?tab=sejours', '/notifications', '/proprietaire/biens', '/proprietaire/validation',
    ]);
  });
});
