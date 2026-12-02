"""Browser regression: python3 src/lib/desktopMapFocus.test.py (preview running)."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright


async def check_desktop_focus():
    shots = Path('/tmp/browser/map-overview')
    shots.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        page = await browser.new_page(viewport={'width': 1036, 'height': 537})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        await page.goto('http://localhost:8080/resultats?q=&focus=p7', wait_until='domcontentloaded')
        card = page.locator('main .group').first
        await card.wait_for()
        await page.wait_for_timeout(4000)
        await card.hover()
        await page.wait_for_timeout(1300)
        pane = page.locator('aside .leaflet-map-pane')
        focused_position = await pane.evaluate('(el) => el.style.transform')
        focused_pins = await page.locator('aside .leaflet-marker-icon').count()
        bounds = await page.locator('aside .leaflet-container').bounding_box()
        assert bounds is not None
        # Move directly from a card to empty map space, not to its marker.
        await page.mouse.move(bounds['x'] + 20, bounds['y'] + bounds['height'] - 60)
        await page.wait_for_timeout(2200)
        assert await pane.evaluate('(el) => el.style.transform') == focused_position, 'Map must keep its focused position during exploration'
        assert await page.locator('aside .ssh-pin.is-active').count() == 1, 'Target must stay highlighted when moving to the map'
        await page.screenshot(path=str(shots / 'retained-focus.png'))
        # Only leaving both the cards and the map restores the overview.
        await page.get_by_role('button', name='Retour', exact=True).hover()
        await page.wait_for_timeout(2300)
        assert await page.locator('aside .ssh-pin.is-active').count() == 0
        assert await pane.evaluate('(el) => el.style.transform') != focused_position
        assert await page.locator('aside .leaflet-marker-icon').count() > focused_pins
        await page.screenshot(path=str(shots / 'restored-overview.png'))
        # Area selection continues to filter the same homes in the left list.
        await page.get_by_role('button', name='Choisir un quartier ou une ville dans la liste').click()
        await page.get_by_role('button', name='Bassinko', exact=True).click()
        await page.wait_for_timeout(1800)
        assert await page.locator('main .group').count() == 1
        assert await page.locator('main .group h3').inner_text() == 'Villa meublée standing Bassinko'
        await page.get_by_role('button', name='Effacer la zone', exact=True).click()
        await page.wait_for_timeout(1800)
        assert await page.locator('main .group').count() > 1
        await page.set_viewport_size({'width': 390, 'height': 844})
        await page.wait_for_timeout(700)
        assert await page.get_by_role('textbox', name='Rechercher un quartier ou une ville').count() == 0
        assert not errors, errors
        await browser.close()
        print('PASS: map focus retained, overview restored, shared zone filtering, phone unchanged')


if __name__ == '__main__':
    asyncio.run(check_desktop_focus())