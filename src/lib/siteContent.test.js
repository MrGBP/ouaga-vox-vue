import { describe, it, expect, mock } from 'bun:test';
mock.module('@/integrations/supabase/client', () => ({ supabase: {} }));
const { footerLinks, validateContact, whatsappUrl, CANCELLATION_TIERS } = await import('./siteContent.ts');

describe('footer', () => {
  const pages = [
    { slug: 'a-propos', title: 'À propos', status: 'published', footer_group: 'sapsaphouse', sort_order: 1 },
    { slug: 'comment-ca-marche', title: 'Comment ça marche', status: 'draft', footer_group: 'sapsaphouse', sort_order: 2 },
  ];
  it('never links to a page that is not published', () => {
    const labels = footerLinks('sapsaphouse', pages).map(l => l.label);
    expect(labels).toEqual(['À propos', 'Contact']);
  });
});

describe('cancellation policy', () => {
  it('refunds 100 % beyond 48 h, 50 % between 48 h and 24 h, nothing after', () => {
    expect(CANCELLATION_TIERS.map(t => t.refund)).toEqual(['100 %', '50 %', 'Aucun remboursement']);
  });
});

describe('contact form', () => {
  const ok = { name: 'Awa', phone: '+226 70 00 00 00', email: '', subject: 'Réservation', propertyRef: '', message: 'Bonjour, une question.', website: '' };
  it('accepts a complete request without e-mail', () => expect(validateContact(ok)).toEqual({}));
  it('requires name, phone, subject and message, and checks the e-mail when given', () => {
    const e = validateContact({ ...ok, name: '', phone: '12', email: 'x', subject: '', message: 'court' });
    expect(Object.keys(e).sort()).toEqual(['email', 'message', 'name', 'phone', 'subject']);
  });
  it('builds the WhatsApp link from the support number', () => {
    expect(whatsappUrl('+226 50 44 25 95')).toBe('https://wa.me/22650442595');
    expect(whatsappUrl('')).toBe(null);
  });
});
