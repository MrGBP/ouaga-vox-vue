import { describe, it, expect, mock } from 'bun:test';
let signedIn = false;
const rpc = mock(async () => ({ data: 'D-TEST', error: null }));
mock.module('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: signedIn ? { id: 'test-user' } : null }, error: null }) },
  rpc,
} }));
const { footerLinks, validateContact, whatsappUrl, CANCELLATION_TIERS, submitContactRequest } = await import('./siteContent.ts');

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
  it('accepts customer feedback with subject Avis in the existing inbox', () => expect(validateContact({ ...ok, subject: 'Avis' })).toEqual({}));
  it('rejects feedback without a signed-in account before sending', async () => {
    signedIn = false;
    rpc.mockClear();
    await expect(submitContactRequest({ ...ok, subject: 'Avis' })).rejects.toThrow('Connectez-vous pour laisser un avis.');
    expect(rpc).not.toHaveBeenCalled();
  });
  it('sends signed-in feedback through the existing contact function with subject Avis', async () => {
    signedIn = true;
    rpc.mockClear();
    expect(await submitContactRequest({ ...ok, subject: 'Avis' })).toBe('D-TEST');
    expect(rpc).toHaveBeenCalledWith('submit_contact_request', expect.objectContaining({ _subject: 'Avis', _message: ok.message }));
    signedIn = false;
  });
  it('requires name, phone, subject and message, and checks the e-mail when given', () => {
    const e = validateContact({ ...ok, name: '', phone: '12', email: 'x', subject: '', message: 'court' });
    expect(Object.keys(e).sort()).toEqual(['email', 'message', 'name', 'phone', 'subject']);
  });
  it('builds the WhatsApp link from the support number', () => {
    expect(whatsappUrl('+226 50 44 25 95')).toBe('https://wa.me/22650442595');
    expect(whatsappUrl('')).toBe(null);
  });
});
