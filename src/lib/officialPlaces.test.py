"""Lot 2 regression: copy/search by reference, official neighbourhoods and places, « Autre ».
Creates one neighbourhood and one official place with random names and removes those exact rows."""
import asyncio,re,uuid
from pathlib import Path
from urllib.parse import unquote_plus
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/lot2');expect.set_options(timeout=15_000)
TAG=str(uuid.uuid4())[:8];Q='Quartier test '+TAG;POI='Marché officiel '+TAG
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  c=await signed_in_context(b,viewport={'width':1280,'height':1800})
  await c.grant_permissions(['clipboard-read','clipboard-write'],origin='http://localhost:8080')
  page=await c.new_page();page.on('pageerror',lambda e:print('PAGEERROR',e))
  page.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
  cap={}
  def capture(req):
   if '/rest/v1/' in req.url and 'authorization' in req.headers:
    cap.update(base=req.url.split('/rest/v1/')[0],headers={k:v for k,v in req.headers.items() if k in ('apikey','authorization')})
  page.on('request',capture)
  async def call(path,method='GET'):
   r=await c.request.fetch(cap['base']+'/rest/v1/'+path,method=method,headers=cap['headers']);assert r.ok,(r.status,await r.text());return r
  async def overpass(route):
   m=re.search(r'around:1000,([-0-9.]+),([-0-9.]+)',unquote_plus(route.request.post_data or ''));lat,lng=map(float,m.groups())
   await route.fulfill(json={'elements':[
    {'id':910001,'type':'node','lat':lat+0.0005,'lon':lng,'tags':{'amenity':'marketplace','name':'Marché carte '+TAG}},
    {'id':910002,'type':'node','lat':lat+0.001,'lon':lng,'tags':{'amenity':'pharmacy','name':'Pharmacie carte '+TAG}}]})
  await c.route('**/overpass-api.de/**',overpass)
  qid=pid=None
  try:
   await page.goto('http://localhost:8080/admin/biens-live',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Biens (production)',exact=True)).to_be_visible()
   rows=page.locator('tbody tr')
   await expect(rows.nth(1)).to_be_visible()
   refs=await (await call('properties?select=ref_code,title&order=created_at.asc&limit=2')).json()
   ref=refs[0]['ref_code'];other=refs[1]['ref_code']
   search=page.get_by_role('searchbox',name='Rechercher un bien',exact=True)
   for q in ['#'+ref,ref.lower().replace('-',''),ref.split('-')[1]]:
    await search.fill(q)
    await expect(rows).to_have_count(1)
    await expect(rows.first.get_by_text('#'+ref,exact=True)).to_be_visible()
   assert 'q=' in page.url
   await rows.first.get_by_role('button',name='Copier la référence #'+ref,exact=True).click()
   await expect(page.get_by_text('Référence #'+ref+' copiée',exact=True)).to_be_visible()
   assert await page.evaluate('navigator.clipboard.readText()')=='#'+ref
   await search.fill('aucun-bien-'+TAG)
   await expect(page.get_by_text('Aucun bien ne correspond à cette recherche.',exact=True)).to_be_visible()
   await search.fill('')
   await expect(page.get_by_text('#'+other,exact=True)).to_be_visible()
   await page.screenshot(path=str(OUT/'search.png'))
   print('check 1 ok: admin search by reference (3 spellings), empty state, copy to clipboard')

   await page.goto('http://localhost:8080/admin/moderation?q=%23'+ref,wait_until='domcontentloaded')
   await expect(page.get_by_text('#'+ref,exact=True)).to_be_visible()
   await expect(page.get_by_text('#'+other,exact=True)).to_have_count(0)
   print('check 2 ok: moderation finds a reference across statuses from the link')

   await page.goto('http://localhost:8080/admin/lieux?ville=Ouagadougou',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Quartiers et lieux proches',exact=True)).to_be_visible()
   await page.get_by_role('textbox',name='Nom du nouveau quartier',exact=True).fill(Q)
   await page.get_by_role('textbox',name='Latitude du quartier',exact=True).fill('12.9')
   await page.get_by_role('textbox',name='Longitude du quartier',exact=True).fill('-1.9')
   await page.get_by_role('button',name='Ajouter le quartier',exact=True).click()
   qrow=page.get_by_role('row').filter(has_text=Q)
   await expect(qrow).to_be_visible()
   qid=(await (await call('locations?select=id&quartier=eq.'+Q)).json())[0]['id']
   await page.get_by_role('tab',name='Lieux proches',exact=True).click()
   await page.get_by_role('textbox',name='Nom du nouveau lieu',exact=True).fill(POI)
   await page.get_by_role('combobox',name='Catégorie du lieu',exact=True).select_option('market')
   await page.get_by_role('combobox',name='Quartier du lieu',exact=True).select_option(Q)
   await expect(page.get_by_role('textbox',name='Latitude du lieu',exact=True)).to_have_value('12.9')
   await page.get_by_role('textbox',name='Latitude du lieu',exact=True).fill('12.905')
   await page.get_by_role('button',name='Ajouter le lieu',exact=True).click()
   await expect(page.get_by_role('row').filter(has_text=POI)).to_be_visible()
   pid=(await (await call('pois?select=id&property_id=is.null&name=eq.'+POI)).json())[0]['id']
   await page.screenshot(path=str(OUT/'places.png'))
   print('check 3 ok: official neighbourhood and official place added from the admin screen')

   await page.goto('http://localhost:8080/admin/biens-live',wait_until='domcontentloaded')
   await page.get_by_role('button',name='Nouveau bien',exact=True).click()
   await page.get_by_role('textbox',name='Villa moderne à Tampouy',exact=True).fill('Brouillon test '+TAG)
   await page.get_by_role('textbox',name='Décris ton bien (min. 20 caractères)…',exact=True).fill('Brouillon jamais enregistré, pour vérifier les quartiers et lieux officiels.')
   await page.get_by_role('spinbutton',name='Prix / nuit (FCFA) *',exact=True).fill('20000')
   await page.get_by_role('button',name='Suivant →',exact=True).click()
   await page.get_by_role('textbox',name='https://… (lien)',exact=True).fill('http://localhost:8080/placeholder.svg')
   await page.get_by_role('button',name='Ajouter',exact=True).filter(visible=True).last.click()
   await page.get_by_role('button',name='Suivant →',exact=True).click()
   quartier=page.get_by_role('textbox',name='Quartier, ville, commune…',exact=True)
   await quartier.fill(Q)
   await page.get_by_role('button',name=Q,exact=True).click()
   await expect(page.get_by_role('textbox',name='Nom du lieu : Marché',exact=True)).to_have_value(POI)
   await expect(page.get_by_role('textbox',name='Nom du lieu : Pharmacie',exact=True)).to_have_value('Pharmacie carte '+TAG)
   await expect(page.get_by_text('Officiel',exact=True)).to_be_visible()
   await page.screenshot(path=str(OUT/'form-official.png'))
   print('check 4 ok: form prefers the official place and completes with map suggestions')
   await quartier.fill('Secteur inconnu '+TAG)
   await page.get_by_role('button',name=re.compile('^Autre : « Secteur inconnu '+TAG)).click()
   await expect(page.get_by_role('status').filter(has_text='Quartier hors de la liste officielle')).to_be_visible()
   await expect(page.get_by_role('textbox',name='Nom du lieu : Marché',exact=True)).to_have_count(0)
   await expect(quartier).to_have_value('Secteur inconnu '+TAG)
   await page.screenshot(path=str(OUT/'form-other.png'))
   print('check 5 ok: « Autre » keeps an unlisted neighbourhood and asks to place the pin')

   await page.goto('http://localhost:8080/admin/lieux?ville=Ouagadougou&onglet=lieux',wait_until='domcontentloaded')
   await page.get_by_role('button',name='Supprimer '+POI,exact=True).click()
   await expect(page.get_by_role('row').filter(has_text=POI)).to_have_count(0)
   await page.get_by_role('tab',name='Quartiers',exact=True).click()
   await page.get_by_role('button',name='Supprimer '+Q,exact=True).click()
   await expect(page.get_by_role('row').filter(has_text=Q)).to_have_count(0)
   assert await (await call('locations?select=id&id=eq.'+qid)).json()==[] and await (await call('pois?select=id&id=eq.'+pid)).json()==[]
   qid=pid=None
   print('check 6 ok: both removed from the admin screen')
  except Exception:
   print('FAILED',page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/'failure.png'));raise
  finally:
   if cap:
    if pid: await call('pois?id=eq.'+pid,'DELETE')
    if qid: await call('locations?id=eq.'+qid,'DELETE')
    print('fixtures removed')
   await b.close()
asyncio.run(main())
