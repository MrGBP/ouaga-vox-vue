// Basic amenities pre-checked when a listing is furnished. The owner can untick any of them.
export const FURNISHED_DEFAULT_FEATURES = [
  'lit', 'meuble', 'climatisation', 'ventilateur', 'cuisine_equipee', 'frigo', 'eau_courante',
] as const;

/** Adds the basics without removing what is already ticked. */
export const withFurnishedDefaults = (features: string[]): string[] =>
  [...features, ...FURNISHED_DEFAULT_FEATURES.filter(k => !features.includes(k))];
