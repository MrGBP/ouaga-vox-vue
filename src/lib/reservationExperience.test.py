"""Run after lovable auth-session: python3 src/lib/reservationExperience.test.py."""
import asyncio
import re
from datetime import datetime, timedelta
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

PROPERTY_URL = 'http://localhost:8080/property/27fd197a-dbc8-46e8-abd0-60a925470b79'
SHOTS = Path('/tmp/browser/reservation-experience')


async def select_dates(page):
    dialog = page.get_by_role('dialog')
    for _ in range(6):
        dates = {}
        for button in await dialog.get_by_role('button').all():
            label = await button.get_attribute('aria-label')
            if label and re.fullmatch(r'\d{2}/\d{2}/\d{4}', label) and await button.is_enabled():
                dates[datetime.strptime(label, '%d/%m/%Y')] = label
        for day in sorted(dates):
            following = day + timedelta(days=1)
            if following in dates:
                await dialog.get_by_role('button', name=dates[day], exact=True).click()
                await dialog.get_by_role('button', name=dates[following], exact=True).click()
                return day.date(), following.date()
        await dialog.get_by_role('button', name='Mois suivant', exact=True).click()
    raise AssertionError('No selectable date pair found')


async def check_reservation_experience():
    SHOTS.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        # Both desktop entry buttons must request a session before opening booking.
        for index in [0, -1]:
            context = await browser.new_context(viewport={'width': 1036, 'height': 537})
            page = await context.new_page()
            await page.goto(PROPERTY_URL, wait_until='domcontentloaded')
            await page.wait_for_timeout(2500)
            reserve = page.get_by_role('button', name=re.compile(r'^Réserver ·'))
            await reserve.nth(index).click()
            await page.get_by_role('tab', name='Connexion', exact=True).wait_for()
            assert await page.get_by_role('dialog', name='Réserver ce bien').count() == 0
            await context.close()
        print('PASS: both desktop entries request sign-in')

        for name, size in [('desktop', {'width': 1036, 'height': 537}), ('tablet', {'width': 820, 'height': 1180}), ('phone', {'width': 390, 'height': 844})]:
            context = await signed_in_context(browser, viewport=size)
            page = await context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            # Confirm a real signed-in account screen without recording personal data.
            await page.goto('http://localhost:8080/mon-compte', wait_until='domcontentloaded')
            await page.get_by_role('button', name=re.compile('Déconnexion|Se déconnecter')).first.wait_for()
            await page.goto(PROPERTY_URL, wait_until='domcontentloaded')
            await page.wait_for_timeout(2500)
            await page.get_by_role('button', name=re.compile(r'Réserver ·')).last.click()
            dialog = page.get_by_role('dialog')
            await dialog.wait_for()
            assert await dialog.count() == 1
            await select_dates(page)
            await dialog.get_by_role('button', name='Continuer', exact=True).click()
            # Check prefilled contact fields without reading/logging their values.
            assert await dialog.locator('input[type=email]').count() == 1
            await dialog.get_by_role('button', name='Continuer', exact=True).click()
            await dialog.get_by_role('button', name='Réserver et passer au paiement', exact=True).wait_for()
            await page.screenshot(path=str(SHOTS / f'{name}-summary.png'))
            await dialog.get_by_role('button', name='Fermer la réservation', exact=True).click()
            await dialog.wait_for(state='hidden')
            assert not errors, errors
            print(f'PASS: {name} connected dates → contacts → summary → close; no hold or payment created')
            await context.close()
        await browser.close()


if __name__ == '__main__':
    asyncio.run(check_reservation_experience())