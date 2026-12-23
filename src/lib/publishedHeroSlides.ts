type HeroSource = { id: string; admin_status?: string; status?: string; available?: boolean; city?: string; quartier?: string; images?: string[] };

export function publishedHeroSlides(properties: HeroSource[]) {
  return properties.filter(p => p.admin_status === 'published' && p.status !== 'rented' && p.available !== false)
    .flatMap(p => (p.images || []).filter(image => /^https?:\/\//.test(image) && !/placeholder|images\.unsplash\.com/i.test(image)).slice(0, 1)
      .map(image => ({ image, name: [p.city, p.quartier].filter(Boolean).join(' · '), propertyId: p.id })));
}