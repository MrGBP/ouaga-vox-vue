import { test, expect } from 'bun:test';
import { burkinaCityId, prioritizeCity, mapOverviewProperties } from './cityDiscovery';

test('Ouagadougou comes first without hiding Bobo or Manga', () => {
  const items = [{ city: 'Manga' }, { city: 'Bobo-Dioulasso' }, { city: 'Ouagadougou' }];
  expect(prioritizeCity(items, 'Ouaga').map(p => p.city)).toEqual(['Ouagadougou', 'Manga', 'Bobo-Dioulasso']);
  expect(items[0].city).toBe('Manga');
});
test('Burkina detection recognizes Bobo and Manga, not other countries', () => {
  expect(burkinaCityId('Bobo Dioulasso')).toBe('bobo-dioulasso');
  expect(burkinaCityId('Manga')).toBe('manga');
  expect(burkinaCityId('Accra')).toBeUndefined();
});

test('Map overview keeps the latest explicit search instead of switching to the detected city', () => {
  const results = [{ id: 'studio', city: 'Manga' }, { id: 'maison', city: 'Manga' }];
  expect(mapOverviewProperties(results, 'Ouagadougou', true)).toEqual(results);
});

test('Without a search, overview shows several homes in the detected or selected city', () => {
  const results = [{ id: 'villa', city: 'Ouagadougou' }, { id: 'studio', city: 'Ouaga' }, { id: 'chambre', city: 'Manga' }];
  expect(mapOverviewProperties(results, 'Ouagadougou', false).map(p => p.id)).toEqual(['villa', 'studio']);
});

test('Overview falls back to multiple available homes if the nearby city has only one or none', () => {
  const results = [{ id: 'maison', city: 'Manga' }, { id: 'studio', city: 'Bobo-Dioulasso' }];
  expect(mapOverviewProperties(results, 'Manga', false)).toEqual(results);
  expect(mapOverviewProperties(results, 'Ouagadougou', false)).toEqual(results);
});