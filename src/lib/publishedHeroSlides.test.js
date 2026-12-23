import { describe, it, expect } from 'bun:test';
import { publishedHeroSlides } from './publishedHeroSlides.ts';
describe('desktop published photo carousel', () => {
  const p = { id: 'real', admin_status: 'published', city: 'Ouagadougou', quartier: 'Ouaga 2000', images: ['https://example.com/real-photo.jpg'] };
  it('uses only published listing photos, not samples, drafts or rented homes', () => {
    expect(publishedHeroSlides([p, { ...p, id: 'draft', admin_status: 'pending' }, { ...p, id: 'demo', admin_status: undefined }, { ...p, status: 'rented' }])).toEqual([{ image: p.images[0], name: 'Ouagadougou · Ouaga 2000', propertyId: 'real' }]);
  });
  it('does not substitute inspiration pictures when photos are absent', () => {
    expect(publishedHeroSlides([{ ...p, images: [] }, { ...p, images: ['/placeholder-property.svg'] }])).toEqual([]);
  });
});