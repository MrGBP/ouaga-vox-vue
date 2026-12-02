"""Desktop detail/map/back flow. Synthetic POIs are intercepted, never written."""
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright

PROPERTY_ID = '27fd197a-dbc8-46e8-abd0-60a925470b79'
ROOT = 'http://localhost:8080'
SHOTS = Path('/tmp/browser/property-map')

async def main():
 SHOTS.mkdir(parents=True, exist_ok=True)
 async with async_playwright() as p:
  browser = await p.chromium.launch(headless=True)
  page = await browser.new_page(viewport={'width': 1036, 'height': 537})
  errors = []
  page.on('pageerror', lambda error: errors.append(str(error)))
  await page.goto(f'{ROOT}/property/{PROPERTY_ID}')
  await page.get_by_role('button', name='Voir sur la carte', exact=False).wait_for(timeout=60000)
  title = await page.locator('h1').inner_text()

  async def nearby_places(route):
   from urllib.parse import urlparse, parse_qs
   query = parse_qs(urlparse(route.request.url).query)
   lat_bounds = query.get('latitude', ['gte.12.3', 'lte.12.4'])
   lng_bounds = query.get('longitude', ['gte.-1.6', 'lte.-1.5'])
   lat = sum(float(v.split('.', 1)[1]) for v in lat_bounds) / len(lat_bounds)
   lng = sum(float(v.split('.', 1)[1]) for v in lng_bounds) / len(lng_bounds)
   places = [{'id': f'fixture-{i}', 'name': f'Lieu de test {i+1}', 'type': 'pharmacy', 'latitude': lat + (i+1)*0.001, 'longitude': lng + (i+1)*0.001, 'property_id': PROPERTY_ID} for i in range(4)]
   await route.fulfill(status=200, content_type='application/json', body=json.dumps(places))
  await page.route('**/rest/v1/pois?*', nearby_places)

  await page.goto(ROOT + '/')
  await page.get_by_role('link', name='Carte interactive', exact=True).wait_for(timeout=60000)
  await page.get_by_role('link', name='Carte interactive', exact=True).click()
  await page.get_by_role('img', name=title, exact=True).first.wait_for(timeout=60000)
  listing_url = page.url
  await page.get_by_role('img', name=title, exact=True).first.locator('..').locator('..').get_by_role('button', name='Voir le bien', exact=True).click()
  await page.get_by_role('button', name='Voir sur la carte', exact=False).wait_for(timeout=60000)
  detail_url = page.url
  await page.get_by_role('button', name='Voir sur la carte', exact=False).scroll_into_view_if_needed()
  detail_scroll = await page.locator('main').evaluate('(el) => el.scrollTop')
  await page.get_by_role('button', name='Voir sur la carte', exact=False).click()
  await page.get_by_role('heading', name='À proximité', exact=True).wait_for(timeout=60000)
  await page.get_by_text('Lieu de test 4', exact=True).wait_for(timeout=15000)
  assert await page.locator('.ssh-pin').count() == 1, 'Only the selected property must be mapped'
  assert await page.locator('.ssh-pin.is-active').count() == 1
  assert await page.locator('.leaflet-overlay-pane path').count() == 4, 'Four nearby places must be mapped'
  assert await page.get_by_role('heading', name='Biens similaires', exact=True).count() == 1
  assert await page.get_by_role('button', name='Rechercher un quartier ou une ville').count() == 0
  box = await page.get_by_role('complementary', name='Carte du bien sélectionné').bounding_box()
  assert box['y'] >= 0 and box['y'] + box['height'] <= 537
  await page.screenshot(path=str(SHOTS / 'with-pois.png'))
  await page.get_by_role('button', name='Retour à la fiche', exact=True).click()
  await page.get_by_role('button', name='Voir sur la carte', exact=False).wait_for(timeout=60000)
  await page.wait_for_timeout(400)
  assert page.url == detail_url
  assert abs(await page.locator('main').evaluate('(el) => el.scrollTop') - detail_scroll) < 3
  await page.get_by_role('button', name='Retour', exact=True).click()
  await page.get_by_role('button', name='Voir le bien', exact=True).first.wait_for(timeout=60000)
  assert page.url == listing_url
  await page.get_by_role('button', name='Retour', exact=True).click()
  await page.wait_for_url(ROOT + '/')
  print('Desktop: one highlighted property, four POIs, similar suggestions, detail scroll and all three back steps verified.')

  # A shared/direct link returns to the detail without creating a map/detail loop.
  await page.goto(f'{ROOT}/resultats?propertyMap={PROPERTY_ID}')
  await page.get_by_role('button', name='Retour à la fiche', exact=True).click()
  await page.wait_for_url(f'{ROOT}/property/{PROPERTY_ID}')
  print('Direct map URL returns to detail by replacement.')

  await page.set_viewport_size({'width': 390, 'height': 844})
  await page.goto(f'{ROOT}/property/{PROPERTY_ID}')
  await page.get_by_role('button', name='Voir sur la carte', exact=False).wait_for(timeout=60000)
  await page.get_by_role('button', name='Voir sur la carte', exact=False).click()
  await page.wait_for_timeout(1500)
  assert 'propertyMap=' not in page.url
  assert await page.get_by_role('button', name='Retour à la fiche', exact=True).count() == 0
  print('Phone retains its existing map navigation; runtime errors:', errors)
  assert not errors
  await browser.close()

asyncio.run(main())
