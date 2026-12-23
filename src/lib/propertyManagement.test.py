"""Listing-management regression. Creates one pending fixture and deletes that exact ID.
Public cards/details use a response fixture: nothing is published for this check.
"""
import asyncio,json,re
from pathlib import Path
from urllib.parse import unquote_plus
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/property-management')
TITLE='Test gestion SapSapHouse temporaire'
async def main():
 OUT.mkdir(parents=True,exist_ok=True)
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  c=await signed_in_context(b,viewport={'width':1280,'height':1800})
  page=await c.new_page();page.on('pageerror',lambda e:print('PAGEERROR',e))
  async def failed_response(resp):
   if '/rest/v1/' in resp.url and resp.status >= 400: print('REQUEST FAILED',resp.request.method,resp.url.split('/rest/v1/')[1].split('?')[0],resp.status,await resp.text())
  page.on('response',failed_response)
  created=None;headers=None;base=None
  try:
   async def overpass(route):
    q=unquote_plus(route.request.post_data or '')
    match=re.search(r'around:1000,([-0-9.]+),([-0-9.]+)',q)
    lat,lng=map(float,match.groups())
    await route.fulfill(json={'elements':[
     {'id':900001,'type':'node','lat':lat+0.001,'lon':lng,'tags':{'amenity':'pharmacy','name':'Pharmacie test gestion'}},
     {'id':900002,'type':'node','lat':lat,'lon':lng+0.001,'tags':{'amenity':'bus_station','name':'Gare test gestion'}},
     {'id':900003,'type':'node','lat':lat+0.001,'lon':lng+0.001,'tags':{'shop':'supermarket','name':'Commerce test gestion'}}]})
   await c.route('**/overpass-api.de/**',overpass)
   await page.goto('http://localhost:8080/proprietaire/biens',wait_until='domcontentloaded')
   await expect(page.get_by_role('button',name='Publier un bien',exact=True)).to_be_visible()
   await page.get_by_role('dialog',name='Choix des cookies').get_by_role('button',name='Refuser',exact=True).click()
   await page.get_by_role('button',name='Publier un bien',exact=True).click()
   await page.get_by_role('textbox',name='Villa moderne à Tampouy',exact=True).fill(TITLE)
   await page.get_by_role('textbox',name='Décris ton bien (min. 20 caractères)…',exact=True).fill('Annonce temporaire pour vérifier la gestion des biens et la synchronisation du tarif à la nuitée.')
   await page.get_by_role('spinbutton',name='Prix / nuit (FCFA) *',exact=True).fill('25300')
   await expect(page.get_by_role('button',name='📅 Au mois',exact=True)).to_have_count(0)
   await page.get_by_role('button',name='Suivant →',exact=True).click()
   for name in ['Lit','Climatisation','Ventilateur','Cuisine équipée','Frigo']:
    await expect(page.get_by_role('checkbox',name=re.compile(r'^.*'+name+'$'))).to_be_checked()
   await page.get_by_role('checkbox',name=re.compile(r'^.*Frigo$')).uncheck()
   await expect(page.get_by_role('checkbox',name=re.compile(r'^.*Frigo$'))).not_to_be_checked()
   await page.get_by_role('textbox',name='https://… (lien)',exact=True).fill('http://localhost:8080/placeholder.svg')
   await page.get_by_role('button',name='Ajouter',exact=True).filter(visible=True).last.click()
   await page.get_by_role('button',name='Suivant →',exact=True).click()
   await expect(page.get_by_role('combobox',name='Ville',exact=True)).to_have_value('Ouagadougou')
   await page.get_by_role('textbox',name='Quartier, ville, commune…',exact=True).fill('Zogona')
   await page.get_by_role('button',name='Zogona · Arrondissement 5',exact=True).click()
   await expect(page.get_by_role('textbox',name='Nom du lieu : Pharmacie',exact=True)).to_have_value('Pharmacie test gestion')
   await page.get_by_role('textbox',name='Nom du lieu : Pharmacie',exact=True).fill('Pharmacie modifiée — test')
   await page.get_by_role('button',name='Retirer Commerce test gestion',exact=True).click()
   await expect(page.get_by_role('textbox',name='Nom du lieu : Supermarché',exact=True)).to_have_count(0)
   await page.screenshot(path=str(OUT/'location.png'))
   print('check 1 ok: equipment defaults and untick; POIs auto-filled, edited and removed')
   # Preserve the real profile's prefilled phone; never overwrite it with a test number.
   await expect(page.get_by_role('textbox',name='70 00 00 00',exact=True)).not_to_have_value('')
   await page.get_by_role('button',name='Suivant →',exact=True).click()
   await expect(page.get_by_text(re.compile('25.300 FCFA/nuit'))).to_be_visible()
   await page.get_by_role('checkbox',name=re.compile('Je confirme que toutes les informations fournies sont exactes.')).check()
   async with page.expect_response(lambda r: '/rest/v1/properties' in r.url and r.request.method=='POST') as response:
    await page.get_by_role('button',name=re.compile('Enregistrer')).click()
   resp=await response.value;data=await resp.json()
   created=data['id'] if isinstance(data,dict) else data[0]['id']
   headers={'apikey':resp.request.headers.get('apikey'),'Authorization':resp.request.headers.get('authorization')}
   base=resp.url.split('/rest/v1/')[0]
   await expect(page.get_by_role('heading',name='Nouveau bien',exact=True)).to_have_count(0)
   await expect(page.get_by_role('heading',name=TITLE,exact=True)).to_be_visible()
   stored=await c.request.get(base+'/rest/v1/properties?id=eq.'+created+'&select=*',headers=headers)
   row=(await stored.json())[0]
   assert row['price']==25300 and row['features']['__rent_mode']=='nuit'
   assert row['ref_code'].startswith('BN-') and not row['features'].get('frigo',False)
   ref=row['ref_code']
   api=await c.request.post(base+'/rest/v1/rpc/quote_stay',headers=headers,data={'_property_id':created,'_check_in':'2027-03-01','_check_out':'2027-03-03'})
   quote=await api.json();assert quote['base_per_night']==25300 and quote['total']==50600,quote
   await c.request.patch(base+'/rest/v1/properties?id=eq.'+created,headers=headers,data={'ref_code':'BN-999999'})
   record=await c.request.get(base+'/rest/v1/properties?id=eq.'+created+'&select=ref_code',headers=headers)
   assert (await record.json())[0]['ref_code']==ref
   pois=await c.request.get(base+'/rest/v1/pois?property_id=eq.'+created+'&select=name',headers=headers)
   names=[p['name'] for p in await pois.json()];assert 'Pharmacie modifiée — test' in names and 'Commerce test gestion' not in names,names
   print('check 2 ok: saved nightly price, generated immutable ID, two-night quote and selected POIs')
   card=page.get_by_role('heading',name=TITLE,exact=True).locator('xpath=../..')
   await expect(card.get_by_text('#'+ref,exact=True)).to_be_visible()
   await card.get_by_role('button',name='Modifier',exact=True).click()
   await expect(page.get_by_role('spinbutton',name='Prix / nuit (FCFA) *',exact=True)).to_have_value('25300')
   await expect(page.get_by_text('Référence du bien : #'+ref,exact=True)).to_be_visible()
   await page.get_by_role('button',name='Suivant →',exact=True).click()
   await expect(page.get_by_role('checkbox',name=re.compile(r'^.*Frigo$'))).not_to_be_checked()
   await page.get_by_role('button',name='Suivant →',exact=True).click()
   await expect(page.get_by_role('textbox',name='Nom du lieu : Pharmacie',exact=True)).to_have_value('Pharmacie modifiée — test')
   print('check 3 ok: reopen preserves price, ID, unticked equipment and manual POI name')
   await page.goto('http://localhost:8080/admin/biens-live',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Biens (production)',exact=True)).to_be_visible()
   adminrow=page.get_by_role('row').filter(has_text=TITLE)
   await adminrow.get_by_role('button',name='Modifier',exact=True).click()
   await expect(page.get_by_role('spinbutton',name='Prix / nuit (FCFA) *',exact=True)).to_have_value('25300')
   await expect(page.get_by_text('Référence du bien : #'+ref,exact=True)).to_be_visible()
   await page.screenshot(path=str(OUT/'admin.png'))
   print('check 4 ok: admin modification shows same price and ID')
   row['admin_status']='published'
   async def detail(route):
    if 'id=eq.'+created in route.request.url: await route.fulfill(json=[row])
    else: await route.continue_()
   await c.route('**/rest/v1/properties?**',detail)
   await page.goto('http://localhost:8080/bien/'+created,wait_until='domcontentloaded')
   # Public heading is the generated title; the owner's short name is shown under it.
   await expect(page.get_by_role('heading',name=re.compile(r' · Zogona$'),level=1)).to_be_visible()
   await expect(page.get_by_text('« '+TITLE+' »',exact=True).first).to_be_visible()
   await expect(page.get_by_text('Référence du bien : #'+ref,exact=True)).to_be_visible()
   await expect(page.get_by_text(re.compile('25.300')).filter(visible=True).first).to_be_visible()
   await page.screenshot(path=str(OUT/'public.png'))
   await page.set_viewport_size({'width':390,'height':844})
   await expect(page.get_by_text('Référence du bien : #'+ref,exact=True)).to_be_visible()
   await page.screenshot(path=str(OUT/'phone.png'))
   print('check 5 ok: public ID and price, desktop and phone; response fixture, not published')
   await c.unroute('**/rest/v1/properties?**',detail)
  except Exception:
   print('FAILED',page.url,await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/'failure.png'));raise
  finally:
   if created and base and headers:
    deleted=await c.request.delete(base+'/rest/v1/properties?id=eq.'+created,headers=headers)
    assert deleted.ok,await deleted.text()
    verify=await c.request.get(base+'/rest/v1/properties?id=eq.'+created+'&select=id',headers=headers)
    assert await verify.json()==[]
    print('check 6 ok: temporary property and related contacts/POIs removed')
   await b.close()
asyncio.run(main())
