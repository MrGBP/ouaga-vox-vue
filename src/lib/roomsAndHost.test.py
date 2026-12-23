"""Lots 3 & 5. Creates one test home (+rooms), reservations and blocks; prints their ids; removes them at the end."""
import asyncio, re, uuid, shutil, json, os
from datetime import date, timedelta
from pathlib import Path
from playwright.async_api import async_playwright, expect
import lovable_playwright_defaults as lpd
from lovable_playwright_defaults import signed_in_context

OUT = Path('/tmp/browser/l35'); SHOTS = OUT / 'screenshots'; SHOTS.mkdir(exist_ok=True)
expect.set_options(timeout=15_000)
B = 'http://localhost:8080'
SB = 'https://hrpfneoeigfqonxtjpuu.supabase.co'
ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhycGZuZW9laWdmcW9ueHRqcHV1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI3MTc1MzgsImV4cCI6MjA3ODI5MzUzOH0.AlbEE79nzC7oXVFhR_zl2TBBo-albw4j65UcfuSVVxk'
KEY = 'sb-hrpfneoeigfqonxtjpuu-auth-token'
OWNER = '5a196527-6e21-444f-9794-edb0eeb811bc'
TAG = str(uuid.uuid4())[:6]
TITLE = f'Villa test {TAG}'
D = lambda n: (date.today() + timedelta(days=n)).isoformat()
SESSION = os.path.expanduser(lpd.SESSION_FILE)

async def ctx(browser, who, **opt):
    shutil.copyfile(OUT / f'{who}-session.json', SESSION)
    return await signed_in_context(browser, **opt)

async def api(page, method, path, body=None, prefer='return=representation'):
    r = await page.evaluate("""async ([method,path,body,prefer,url,anon,key]) => {
      const tok = JSON.parse(localStorage.getItem(key)).access_token;
      const r = await fetch(url+path,{method,headers:{apikey:anon,Authorization:'Bearer '+tok,'Content-Type':'application/json',Prefer:prefer},body:body===null?undefined:JSON.stringify(body)});
      const t = await r.text(); let j=null; try{j=JSON.parse(t)}catch{}; return {status:r.status, json:j, text:j===null?t:null};
    }""", [method, path, body, prefer, SB, ANON, KEY])
    return r

async def rpc(page, fn, args): return await api(page, 'POST', f'/rest/v1/rpc/{fn}', args)
async def avail(page, pid, a, b):
    r = await rpc(page, 'check_availability', {'_property_id': pid, '_check_in': a, '_check_out': b}); assert r['status'] == 200, r; return r['json']
async def hold(page, pid, a, b):
    return await rpc(page, 'create_reservation_hold', {'_property_id': pid, '_check_in': a, '_check_out': b, '_guests': 1, '_name': 'Client Test', '_phone': '70000000', '_message': None})

async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(headless=True)
    oc = await ctx(b, 'owner', viewport={'width': 1280, 'height': 1800}); o = await oc.new_page()
    cc = await ctx(b, 'client', viewport={'width': 1280, 'height': 1800}); c = await cc.new_page()
    for pg, n in ((o, 'OWNER'), (c, 'CLIENT')):
        pg.on('pageerror', lambda e, n=n: print(n, 'PAGEERROR', e))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    home = None; stays = []; page = o
    try:
        await o.goto(B + '/proprietaire', wait_until='domcontentloaded')
        await expect(o.get_by_role('heading', name='Tableau de bord', exact=True)).to_be_visible()
        await c.goto(B + '/', wait_until='domcontentloaded')
        await c.context.add_init_script("try{localStorage.setItem('x','1')}catch(e){}") if False else None
        r = await api(o, 'POST', '/rest/v1/properties', {'owner_id': OWNER, 'title': TITLE, 'type': 'maison_villa_meublee', 'price': 30000, 'quartier': 'Koulouba',
            'address': f'Rue test {TAG}', 'latitude': 12.3301, 'longitude': -1.4711, 'bedrooms': 3, 'bathrooms': 2, 'furnished': True, 'country_code': 'BF',
            'city': 'Ouagadougou', 'description': 'Bien de test automatique', 'features': {'__rent_mode': 'nuit', 'has_kitchen': True}})
        assert r['status'] == 201, r
        home = r['json'][0]; HID = home['id']; REF = home['ref_code']
        print('created home', HID, REF)
        assert home['admin_status'] == 'pending' and home['rental_mode'] == 'entire' and home['listed'] is True

        # 1 — rooms management
        await o.goto(B + '/proprietaire/biens', wait_until='domcontentloaded')
        card = o.locator('.overflow-hidden.flex-col').filter(has=o.get_by_role('heading', name=TITLE, exact=True))
        await card.get_by_role('button', name='Chambres', exact=True).click()
        dlg = o.get_by_role('dialog', name='Location et chambres')
        await expect(dlg.get_by_role('radio', name=re.compile('^Logement entier uniquement'))).to_have_attribute('aria-checked', 'true')
        await dlg.get_by_role('radio', name=re.compile('^Les deux')).click()
        await expect(dlg.get_by_role('radio', name=re.compile('^Les deux'))).to_have_attribute('aria-checked', 'true')
        await dlg.get_by_role('button', name='Ajouter une chambre', exact=True).click()
        await dlg.get_by_label('Nom de la chambre').fill('Chambre bleue')
        await dlg.get_by_role('spinbutton', name='Prix par nuitée (FCFA)', exact=True).fill('10000')
        await dlg.get_by_label('Salle de bain').select_option('privative')
        await dlg.get_by_label('Climatisation ou ventilateur').select_option('clim')
        await dlg.get_by_role('button', name='Enregistrer la chambre', exact=True).click()
        item = dlg.get_by_role('listitem').filter(has_text='Chambre bleue')
        await expect(item).to_contain_text(f'#{REF}-A')
        await expect(item).to_contain_text('Lit double · Salle de bain privée · Climatisation')
        await expect(dlg.get_by_text('Photos de la chambre', exact=True)).to_be_visible()
        await dlg.get_by_role('button', name='Fermer', exact=True).click()
        await item.get_by_role('button', name='Dupliquer cette chambre', exact=True).click()
        copy = dlg.get_by_role('listitem').filter(has_text='Chambre bleue (copie)')
        await expect(copy).to_contain_text(f'#{REF}-B')
        await expect(dlg.get_by_text(re.compile(r'Somme des chambres : 20\s000 FCFA / nuit'))).to_be_visible()
        await dlg.get_by_role('button', name='Utiliser la somme', exact=True).click()
        await expect(dlg.get_by_label('Prix du logement entier')).to_have_value('20000')
        await dlg.get_by_role('button', name='Enregistrer le prix', exact=True).click()
        await expect(o.get_by_text('Prix du logement enregistré', exact=True)).to_be_visible()
        await dlg.screenshot(path=str(SHOTS / 'rooms.png'))
        await dlg.get_by_role('button', name='Terminer', exact=True).click()
        await expect(card).to_contain_text('Les deux · 2 chambres')
        rows = (await api(o, 'GET', f'/rest/v1/properties?parent_id=eq.{HID}&select=id,ref_code,title,owner_id,quartier,type,admin_status,listed,price,features&order=ref_code'))['json']
        assert [x['ref_code'] for x in rows] == [f'{REF}-A', f'{REF}-B'], rows
        assert all(x['owner_id'] == OWNER and x['quartier'] == 'Koulouba' and x['type'] == 'chambre_meublee' and x['admin_status'] == 'pending' and x['listed'] for x in rows), rows
        assert rows[0]['features']['has_kitchen'] is True and rows[0]['features']['__home_bedrooms'] == 3
        RA, RB = rows[0]['id'], rows[1]['id']
        h = (await api(o, 'GET', f'/rest/v1/properties?id=eq.{HID}&select=price,rental_mode'))['json'][0]
        assert h == {'price': 20000, 'rental_mode': 'both'}, h
        print('check 1 ok: mode « Les deux », room added with ref -A, duplicated as -B, sum 20 000 proposed and saved; rooms inherit owner, address and shared equipment')

        # 2 — validated together
        await o.goto(B + f'/admin/moderation?q={REF}-A', wait_until='domcontentloaded')
        await expect(o.get_by_text('Aucun bien ne correspond à cette recherche.', exact=True)).to_be_visible()
        await o.goto(B + f'/admin/moderation?q={REF}', wait_until='domcontentloaded')
        await o.get_by_role('button', name='Examiner', exact=True).click()
        await expect(o.get_by_text('Mode de location :')).to_contain_text('Les deux')
        await expect(o.get_by_text(re.compile(rf'Chambre bleue \(copie\)'))).to_be_visible()
        r = await rpc(c, 'staff_review_property', {'_id': HID, '_decision': 'published', '_note': None}); assert r['status'] != 204 and r['status'] >= 400, r
        r = await rpc(o, 'staff_review_property', {'_id': RA, '_decision': 'published', '_note': None}); assert r['status'] == 204, r
        st = (await api(o, 'GET', f'/rest/v1/properties?or=(id.eq.{HID},parent_id.eq.{HID})&select=admin_status,listed'))['json']
        assert len(st) == 3 and all(x == {'admin_status': 'published', 'listed': True} for x in st), st
        print('check 2 ok: rooms are not separate rows in moderation, the review shows them, one decision publishes the home and both rooms; a client cannot decide')

        # 3 — public display
        await c.goto(B + f'/property/{RA}', wait_until='domcontentloaded')
        await expect(c.get_by_role('heading', level=1)).to_have_text('Chambre dans une maison de 3 chambres · Koulouba')
        await expect(c.get_by_role('link', name=re.compile('Voir le logement entier'))).to_be_visible()
        await c.goto(B + f'/b/{REF}-A', wait_until='domcontentloaded')
        await expect(c).to_have_url(re.compile(RA))
        await c.goto(B + f'/property/{HID}', wait_until='domcontentloaded')
        sec = c.get_by_role('region', name='Chambres de ce logement')
        await expect(sec.get_by_role('link')).to_have_count(2)
        await expect(sec).to_contain_text(re.compile(r'Chambre bleue.*10\s000 FCFA / nuit'))
        await sec.screenshot(path=str(SHOTS / 'public-rooms.png'))
        print('check 3 ok: room title « Chambre dans une maison de 3 chambres », link to the entire home, short link -A, rooms listed on the home page')

        # 4 — crossed availability, real client booking
        r = await hold(c, RA, D(20), D(22)); assert r['status'] == 200, r; stays.append(r['json']['id']); print('created stay', r['json']['id'])
        assert await avail(c, HID, D(20), D(22)) is False
        assert await avail(c, RB, D(20), D(22)) is True
        r = await hold(c, HID, D(21), D(23)); assert r['status'] >= 400 and 'disponibles' in json.dumps(r, ensure_ascii=False), r
        r = await hold(c, HID, D(30), D(32)); assert r['status'] == 200, r; stays.append(r['json']['id']); print('created stay', r['json']['id'])
        assert await avail(c, RA, D(30), D(32)) is False and await avail(c, RB, D(31), D(33)) is False
        r = await api(o, 'POST', '/rest/v1/blocked_dates', {'property_id': HID, 'owner_id': OWNER, 'date_from': D(20), 'date_to': D(20), 'reason': 'personal'})
        assert r['status'] >= 400 and 'réservation' in json.dumps(r, ensure_ascii=False), r
        r = await api(o, 'POST', '/rest/v1/blocked_dates', {'property_id': RB, 'owner_id': OWNER, 'date_from': D(40), 'date_to': D(41), 'reason': 'personal'})
        assert r['status'] == 201, r
        assert await avail(c, HID, D(40), D(41)) is False and await avail(c, RA, D(40), D(41)) is True
        occ = (await rpc(c, 'get_calendar_occupancy', {'_property_id': HID}))['json']
        assert {x['date_from'] for x in occ} >= {D(20), D(30), D(40)}, occ
        # calendar of the entire home shows the room's nights as taken
        await c.goto(B + f'/property/{HID}', wait_until='domcontentloaded')
        await c.get_by_role('complementary').get_by_role('button', name=re.compile('^Réserver ·')).click()
        cal = c.get_by_role('dialog', name='Réserver ce bien')
        lbl = (date.today() + timedelta(days=20)).strftime('%d/%m/%Y')
        for _ in range(3):
            if await cal.get_by_role('button', name=lbl, exact=True).count(): break
            await cal.get_by_role('button', name='Mois suivant', exact=True).click()
        await expect(cal.get_by_role('button', name=lbl, exact=True)).to_be_disabled()
        await cal.get_by_role('button', name='Fermer la réservation', exact=True).click()
        print('check 4 ok: a booked room blocks the entire home (server + calendar), the booked home blocks its rooms, sibling rooms stay free, owner blocks cross too')

        # 5 — host profile, default rules, own rules, minimum nights
        await o.goto(B + '/proprietaire/profil', wait_until='domcontentloaded')
        await expect(o.get_by_role('heading', name='Mon profil hôte', exact=True)).to_be_visible()
        await o.get_by_label('Numéro Mobile Money', exact=True).fill('7012')
        await o.get_by_role('button', name='Enregistrer mon profil', exact=True).click()
        await expect(o.get_by_text('Le numéro Mobile Money doit contenir au moins 8 chiffres.', exact=True)).to_be_visible()
        await o.get_by_label('Numéro Mobile Money', exact=True).fill('')
        await o.get_by_label('Minimum de nuits').fill('2')
        await o.get_by_label('Règlement de la maison').fill(f'Pas de fête {TAG}')
        await o.get_by_role('button', name='Enregistrer les règles', exact=True).click()
        conf = o.get_by_role('dialog', name='Appliquer ces règles ?')
        await expect(conf).to_contain_text('Séjour minimum : 2 nuits')
        await expect(conf.get_by_text(re.compile(r'Biens concernés \(\d+\)'))).to_be_visible()
        await expect(conf.get_by_role('listitem').filter(has_text=TITLE)).to_be_visible()
        await conf.screenshot(path=str(SHOTS / 'rules-confirm.png'))
        await conf.get_by_role('button', name='Confirmer', exact=True).click()
        await expect(o.get_by_text('Règles par défaut enregistrées', exact=True)).to_be_visible()
        r = await hold(c, RB, D(50), D(51)); assert r['status'] >= 400 and 'Séjour minimum' in json.dumps(r, ensure_ascii=False), r
        await c.goto(B + f'/property/{HID}', wait_until='domcontentloaded')
        rules = c.get_by_role('region', name='Règles du séjour')
        await expect(rules).to_contain_text('Séjour minimum : 2 nuits · arrivée dès 14:00 · départ avant 11:00')
        await expect(rules).to_contain_text(f'Pas de fête {TAG}')
        await o.goto(B + f'/proprietaire/calendrier?bien={RB}', wait_until='domcontentloaded')
        await o.get_by_label('Règles propres à ce bien').check()
        await o.get_by_label('Minimum de nuits').fill('1')
        await o.get_by_role('button', name='Enregistrer les règles', exact=True).click()
        await expect(o.get_by_text('Règles enregistrées', exact=True)).to_be_visible()
        r = await hold(c, RB, D(50), D(51)); assert r['status'] == 200, r; stays.append(r['json']['id']); print('created stay', r['json']['id'])
        r = await hold(c, RA, D(60), D(61)); assert r['status'] >= 400 and 'Séjour minimum' in json.dumps(r, ensure_ascii=False), r
        await o.goto(B + '/proprietaire/profil', wait_until='domcontentloaded')
        await o.get_by_role('button', name='Enregistrer les règles', exact=True).click()
        conf = o.get_by_role('dialog', name='Appliquer ces règles ?')
        await expect(conf.get_by_text(re.compile(r'Biens concernés \(\d+\)'))).to_be_visible()
        await conf.get_by_role('button', name='Annuler', exact=True).click()
        print('check 5 ok: Mobile Money number validated, default rules confirmed with the list of homes, minimum nights refused by the server and shown publicly, « Règles propres à ce bien » overrides')

        # 6 — hourly packages
        await o.goto(B + '/proprietaire/biens', wait_until='domcontentloaded')
        card = o.locator('.overflow-hidden.flex-col').filter(has=o.get_by_role('heading', name=TITLE, exact=True))
        await expect(card.get_by_role('button', name='Chambres', exact=True)).to_be_visible()
        await expect(card.get_by_role('button', name="Forfaits à l'heure", exact=True)).to_have_count(0)
        r = await api(o, 'POST', '/rest/v1/property_hourly_packages', {'property_id': HID, 'hours': 4, 'price': 8000}); assert r['status'] in (201,), r
        # admin (the owner here) bypasses; a non-admin owner is checked by policy — verified with the client below
        await api(o, 'DELETE', f'/rest/v1/property_hourly_packages?property_id=eq.{HID}')
        r = await api(c, 'PATCH', f'/rest/v1/host_profiles?user_id=eq.{OWNER}', {'hourly_enabled': True}); assert r['json'] == [], r
        r = await api(c, 'POST', '/rest/v1/host_profiles', {'user_id': c_uid, 'hourly_enabled': True}, 'resolution=merge-duplicates,return=representation'); assert r['status'] in (200, 201) and r['json'][0]['hourly_enabled'] is False, r
        r = await rpc(c, 'admin_set_host_hourly', {'_user': c_uid, '_enabled': True}); assert r['status'] >= 400, r
        await o.goto(B + '/admin/users-live', wait_until='domcontentloaded')
        me = (await api(o, 'GET', f'/rest/v1/profiles?id=eq.{OWNER}&select=full_name'))['json'][0]['full_name']
        sw = o.get_by_role('switch', name=f"Forfaits à l'heure pour {me}", exact=True)
        await expect(sw).not_to_be_checked()
        await sw.click()
        await expect(o.get_by_text('Forfaits à l’heure activés pour ce propriétaire', exact=True)).to_be_visible()
        await o.goto(B + '/proprietaire/biens', wait_until='domcontentloaded')
        await card.get_by_role('button', name="Forfaits à l'heure", exact=True).click()
        hd = o.get_by_role('dialog', name="Forfaits à l'heure")
        await hd.get_by_label('Durée (heures)').fill('4')
        await hd.get_by_label('Prix (FCFA)').fill('8000')
        await hd.get_by_role('button', name='Ajouter le forfait', exact=True).click()
        await expect(hd.get_by_role('listitem').filter(has_text=re.compile(r'4 h — 8\s000 FCFA'))).to_be_visible()
        await hd.screenshot(path=str(SHOTS / 'hourly-owner.png'))
        st = (await api(o, 'GET', f'/rest/v1/properties?or=(id.eq.{HID},parent_id.eq.{HID})&select=admin_status'))['json']
        assert all(x['admin_status'] == 'pending' for x in st), st
        r = await rpc(o, 'staff_review_property', {'_id': HID, '_decision': 'published', '_note': None}); assert r['status'] == 204, r
        await c.goto(B + f'/property/{HID}', wait_until='domcontentloaded')
        await c.get_by_role('region', name="Forfaits à l'heure").get_by_role('button', name=re.compile(r'4 h — 8\s000 FCFA')).click()
        bd = c.get_by_role('dialog', name="Réserver un forfait à l'heure")
        await bd.get_by_label('Jour', exact=True).fill(D(70))
        await bd.get_by_label("Heure d'arrivée").fill('10:00')
        await bd.get_by_label('Votre nom').fill('Client Test')
        await bd.get_by_label('Votre téléphone').fill('70000000')
        await expect(bd.get_by_role('radio', name='Moi', exact=True)).to_have_attribute('aria-checked', 'true')
        await bd.get_by_role('button', name='Continuer vers le paiement', exact=True).click()
        await expect(bd.get_by_role('heading', name='Paiement Mobile Money', exact=True)).to_be_visible()
        await bd.screenshot(path=str(SHOTS / 'hourly-payment.png'))
        hs = (await api(c, 'GET', f'/rest/v1/public_reservations?property_id=eq.{HID}&check_in=eq.{D(70)}&select=id,total_price,nights,check_out,price_snapshot'))['json']
        assert len(hs) == 1 and hs[0]['total_price'] == 8000 and hs[0]['check_out'] == D(71) and hs[0]['price_snapshot']['kind'] == 'hourly', hs
        stays.append(hs[0]['id']); print('created stay', hs[0]['id'])
        assert await avail(c, HID, D(70), D(71)) is False and await avail(c, RA, D(70), D(72)) is False
        print('check 6 ok: packages only after admin activation (a host cannot switch it on), package edit goes back to review, public booking reaches payment at 8 000 FCFA and blocks the day')

        # 7 — dashboard + phone navigation
        await o.goto(B + '/proprietaire', wait_until='domcontentloaded')
        await expect(o.get_by_role('heading', name='Ce mois-ci', exact=True)).to_be_visible()
        heads = await o.get_by_role('heading', level=3).all_inner_texts()
        assert heads[:4] == ['À faire', 'Mes biens', 'Prochaines arrivées', 'Ce mois-ci'], heads
        await expect(o.get_by_role('link', name=re.compile(r'réservations? payées? attend'))).to_have_count(0)
        row = o.get_by_role('listitem').filter(has=o.get_by_role('heading', name=TITLE, exact=True))
        await expect(row).to_contain_text(f'#{REF}')
        await expect(row).to_contain_text('2 chambres à louer')
        for n in ['Modifier le prix', 'Bloquer des dates', 'Masquer', 'Partager', 'Calendrier']: await expect(row.get_by_role('button', name=n, exact=True)).to_be_visible()
        await row.get_by_role('button', name='Modifier le prix', exact=True).click()
        qd = o.get_by_role('dialog', name='Modifier le prix')
        await expect(qd.get_by_label('Prix par nuitée (FCFA)')).to_have_value('20000')
        await expect(qd).to_contain_text('il sera masqué le temps que SapSapHouse vérifie le nouveau prix')
        await qd.get_by_role('button', name='Annuler', exact=True).click()
        await row.get_by_role('button', name='Masquer', exact=True).click()
        await expect(row.get_by_role('button', name='Remettre en ligne', exact=True)).to_be_visible()
        st = (await api(o, 'GET', f'/rest/v1/properties?or=(id.eq.{HID},parent_id.eq.{HID})&select=admin_status'))['json']
        assert all(x['admin_status'] == 'paused' for x in st), st
        await o.screenshot(path=str(SHOTS / 'dashboard.png'), clip={'x': 0, 'y': 0, 'width': 1280, 'height': 1100})
        mc = await ctx(b, 'owner', viewport={'width': 360, 'height': 780}); m = await mc.new_page(); page = m
        await m.goto(B + '/proprietaire', wait_until='domcontentloaded')
        nav = m.get_by_role('navigation', name='Navigation principale')
        await m.get_by_role('dialog', name='Choix des cookies').get_by_role('button', name='Refuser', exact=True).click()
        await expect(m.get_by_text('mon bien Immo en un clic')).to_be_hidden()
        for n in ['Accueil', 'Profil']: await expect(nav.get_by_role('link', name=n, exact=True)).to_be_visible()
        await expect(nav.get_by_role('link')).to_have_count(5)
        await expect(m.get_by_role('navigation', name='Espace propriétaire')).to_be_hidden()
        await expect(m.get_by_role('heading', name='À faire', exact=True)).to_be_visible()
        over = await m.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'); assert over <= 0, over
        await m.screenshot(path=str(SHOTS / 'dashboard-mobile.png'))
        await nav.get_by_role('link', name='Profil', exact=True).click()
        await expect(m.get_by_role('heading', name='Mon profil hôte', exact=True)).to_be_visible()
        over = await m.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'); assert over <= 0, over
        await m.screenshot(path=str(SHOTS / 'profile-mobile.png'))
        page = o
        print('check 7 ok: dashboard order À faire / Mes biens / Prochaines arrivées / Ce mois-ci, quick actions, hide cascades to rooms, bottom navigation at 360 px without overflow')
    except Exception:
        try:
            print('URL', page.url); print(await page.locator('body').aria_snapshot()); await page.screenshot(path=str(OUT / 'failure.png'))
        except Exception as e: print('snapshot failed', e)
        raise
    finally:
        # cleanup: only rows this run created, by id
        for s in stays: print('del stay', s, (await api(o, 'DELETE', f'/rest/v1/public_reservations?id=eq.{s}'))['status'])
        if home:
            print('del home', (await api(o, 'DELETE', f'/rest/v1/properties?id=eq.{home["id"]}'))['status'])
            print('left', (await api(o, 'GET', f'/rest/v1/properties?or=(id.eq.{home["id"]},parent_id.eq.{home["id"]})&select=id'))['json'])
        print('reset hourly', (await rpc(o, 'admin_set_host_hourly', {'_user': OWNER, '_enabled': False}))['status'])
        print('reset rules', (await api(o, 'PATCH', f'/rest/v1/host_profiles?user_id=eq.{OWNER}', {'default_min_nights': 1, 'house_rules': None, 'default_check_in': '14:00', 'default_check_out': '11:00'}))['status'])
        await b.close()

c_uid = json.load(open(OUT / 'client-session.json'))['user_id']
asyncio.run(main())
