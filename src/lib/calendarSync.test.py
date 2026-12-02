"""Integration check after lovable auth-session; test rows are cancelled and IDs recorded for cleanup."""
import asyncio
import json
import re
from datetime import date, timedelta
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

SHOTS = Path('/tmp/browser/calendar-sync')
HOME = '383282b9-5cee-42d1-ae38-aa472f2533e0'
OWN_HOME = '27fd197a-dbc8-46e8-abd0-60a925470b79'


async def rpc(page, name, args):
    return await page.evaluate('''async ({name,args}) => {
      const {supabase}=await import('/src/integrations/supabase/client.ts');
      const {data,error}=await supabase.rpc(name,args);
      return {data,error:error ? {message:error.message} : null};
    }''', {'name': name, 'args': args})


async def main():
    SHOTS.mkdir(parents=True, exist_ok=True)
    created = []
    blocks = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await signed_in_context(browser, viewport={'width': 1036, 'height': 537})
        page = await context.new_page()
        await page.goto('http://localhost:8080/mon-compte', wait_until='domcontentloaded')
        await page.get_by_role('button', name=re.compile('Déconnexion|Se déconnecter')).first.wait_for()
        try:
            # First valid competing request wins; later calls cannot overwrite it.
            start = date.today() + timedelta(days=35)
            for _ in range(100):
                end = start + timedelta(days=2)
                free = await rpc(page, 'check_availability', {'_property_id': HOME, '_check_in': str(start), '_check_out': str(end)})
                if free['data']: break
                start += timedelta(days=3)
            args = {'_property_id': HOME, '_check_in': str(start), '_check_out': str(end), '_guests': 1, '_name': 'Vérification calendrier', '_phone': '70000000', '_message': 'TEST calendar concurrency'}
            outcomes = await page.evaluate('''async(args) => {
              const {supabase}=await import('/src/integrations/supabase/client.ts');
              return Promise.all([1,2].map(async()=>{
                const {data,error}=await supabase.rpc('create_reservation_hold',args);
                return {id:data?.id,error:error?.message};
              }));
            }''', args)
            created.extend(item['id'] for item in outcomes if item.get('id'))
            assert len(created) == 1, outcomes
            assert sum('disponibles' in (item.get('error') or '') for item in outcomes) == 1, outcomes
            occupied = await rpc(page, 'check_availability', {'_property_id': HOME, '_check_in': str(start), '_check_out': str(end)})
            assert occupied['data'] is False
            print('PASS: two simultaneous holds -> one winner, one conflict, no duplicate')
            await rpc(page, 'cancel_my_reservation', {'_id': created[0]})

            # A real second client flow returns to new dates, never payment.
            await page.goto(f'http://localhost:8080/property/{HOME}', wait_until='domcontentloaded')
            await page.get_by_role('button', name=re.compile('Réserver ·')).last.click()
            await page.wait_for_timeout(1200)
            import importlib.util
            spec = importlib.util.spec_from_file_location('reservation_check', Path(__file__).with_name('reservationExperience.test.py'))
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            chosen_start, chosen_end = await module.select_dates(page)
            dialog = page.get_by_role('dialog')
            await dialog.get_by_role('button', name='Continuer', exact=True).click()
            await dialog.locator('input[type=text]').fill('Vérification calendrier')
            await dialog.locator('input[type=tel]').fill('70000000')
            await dialog.get_by_role('button', name='Continuer', exact=True).click()
            # A competing hold arrives after this user has selected dates.
            first = await rpc(page, 'create_reservation_hold', {**args, '_check_in': str(chosen_start), '_check_out': str(chosen_end)})
            assert first.get('data'), first
            created.append(first['data']['id'])
            await dialog.get_by_role('button', name='Réserver et passer au paiement', exact=True).click()
            await dialog.get_by_role('status').wait_for()
            assert 'Choisissez d’autres dates' in await dialog.get_by_role('status').inner_text()
            assert await dialog.get_by_role('button', name='Mois suivant', exact=True).count() == 1
            assert await dialog.get_by_role('button', name='Continuer', exact=True).is_disabled()
            await page.screenshot(path=str(SHOTS / 'second-request-alternatives.png'))
            print('PASS: losing request returns to refreshed calendar and alternatives, without payment')
            await rpc(page, 'cancel_my_reservation', {'_id': created[-1]})

            # Client calendar updates when the owner closes/reopens a day in another tab.
            await page.goto(f'http://localhost:8080/property/{OWN_HOME}', wait_until='domcontentloaded')
            await page.get_by_role('button', name=re.compile('Réserver ·')).last.click()
            await page.get_by_role('dialog').wait_for()
            await page.wait_for_timeout(1200)
            label = None
            for button in await page.get_by_role('dialog').get_by_role('button').all():
                value = await button.get_attribute('aria-label')
                if value and re.fullmatch(r'\d{2}/\d{2}/\d{4}', value) and await button.is_enabled():
                    label = value
                    break
            assert label
            day = '-'.join(reversed(label.split('/')))
            editor = await context.new_page()
            await editor.goto('http://localhost:8080/proprietaire/calendrier', wait_until='domcontentloaded')
            result = await editor.evaluate('''async({home,day})=>{
              const {supabase}=await import('/src/integrations/supabase/client.ts');
              const {data:{user}}=await supabase.auth.getUser();
              const {data,error}=await supabase.from('blocked_dates').insert({property_id:home,owner_id:user.id,date_from:day,date_to:day,reason:'maintenance',note:'TEST calendar sync'}).select('id').single();
              return {id:data?.id,error:error?.message};
            }''', {'home': OWN_HOME, 'day': day})
            assert result.get('id'), result
            blocks.append(result['id'])
            day_button = page.get_by_role('dialog').get_by_role('button', name=label, exact=True)
            await page.wait_for_timeout(1800)
            assert await day_button.is_disabled(), 'Owner closure must synchronize without reopening the flow'
            await page.screenshot(path=str(SHOTS / 'closed-day.png'))
            await editor.evaluate('''async(id)=>{const {supabase}=await import('/src/integrations/supabase/client.ts'); await supabase.from('blocked_dates').delete().eq('id',id);}''', blocks[0])
            await page.wait_for_timeout(1800)
            assert await day_button.is_enabled(), 'Reopened day must become selectable'
            print('PASS: owner closes/reopens day, live public calendar becomes disabled/enabled')
        finally:
            for id in created:
                await rpc(page, 'cancel_my_reservation', {'_id': id})
            for id in blocks:
                await page.evaluate('''async(id)=>{const {supabase}=await import('/src/integrations/supabase/client.ts'); await supabase.from('blocked_dates').delete().eq('id',id);}''', id)
            (SHOTS / 'cleanup.json').write_text(json.dumps({'reservations': created, 'blocks': blocks}))
            print('Cleanup IDs:', json.dumps({'reservations': created, 'blocks': blocks}))
            await browser.close()


if __name__ == '__main__':
    asyncio.run(main())