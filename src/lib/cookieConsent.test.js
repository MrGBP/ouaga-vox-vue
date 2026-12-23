import { describe, it, expect } from 'bun:test';
import { parseCookieChoice, COOKIE_CHOICE_MS } from './cookieConsent.ts';

describe('cookie choice', () => {
  const now = 1_800_000_000_000;
  it('asks again when nothing was chosen', () => {
    expect(parseCookieChoice(null, now)).toBe(null);
    expect(parseCookieChoice('not json', now)).toBe(null);
  });
  it('is kept for 6 months, then asked again', () => {
    const saved = JSON.stringify({ audience: true, ads: false, savedAt: now - COOKIE_CHOICE_MS + 1000 });
    expect(parseCookieChoice(saved, now)).toEqual({ audience: true, ads: false, savedAt: now - COOKIE_CHOICE_MS + 1000 });
    const old = JSON.stringify({ audience: true, ads: true, savedAt: now - COOKIE_CHOICE_MS - 1000 });
    expect(parseCookieChoice(old, now)).toBe(null);
  });
  it('treats anything but an explicit yes as a refusal', () => {
    const c = parseCookieChoice(JSON.stringify({ audience: 'yes', savedAt: now }), now);
    expect(c.audience).toBe(false);
    expect(c.ads).toBe(false);
  });
});
