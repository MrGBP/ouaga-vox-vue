"""Strict review regression: only touches its newly created fixture; cleans it in finally."""
import asyncio,json,uuid
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/listing-review')
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  c=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  page=await c.new_page();page.on('pageerror',lambda e:print('PAGEERROR',e))
  captured={};pid=None
  def capture(req):
   if '/rest/v1/properties' in req.url and req.method=='GET':
    captured.update(base=req.url.split('/rest/v1/')[0],headers={k:v for k,v in req.headers.items() if k in ('apikey','authorization')})
  page.on('request',capture)
  async def call(path,method='GET',data=None,ok=True):
   response=await c.request.fetch(captured['base']+'/rest/v1/'+path,method=method,headers={**captured['headers'],'Prefer':'return=representation'},data=data)
   if ok: assert response.ok, (response.status,await response.text())
   return response
  async def row(): return (await (await call('properties?id=eq.'+pid)).json())[0]
  async def decision(status,note=None,version=None):
   r=await row()
   return await call('rpc/review_listing_version','POST',{'_id':pid,'_decision':status,'_note':note,'_expected_updated_at':version or r['updated_at']},ok=False)
  async def publish():
   response=await decision('published');assert response.ok,await response.text()
   assert (await row())['admin_status']=='published'
  title='Test révision — '+str(uuid.uuid4())[:8]
  try:
   await page.goto('http://localhost:8080/admin/biens-live',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Biens (production)',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name='Appliquer',exact=True)).to_have_count(0)
   await expect(page.get_by_text('Mise à jour en direct',exact=True)).to_be_visible()
   data={'owner_id':'5a196527-6e21-444f-9794-edb0eeb811bc','title':title,'description':'Annonce temporaire pour vérifier la révision obligatoire.','type':'villa_meublee','price':25300,'quartier':'Quartier test révision','address':'Test uniquement','latitude':14.34567,'longitude':-1.12345,'city':'Ouagadougou','features':{'__rent_mode':'nuit'},'images':['http://localhost:8080/placeholder.svg'],'status':'available','admin_status':'published'}
   created=await (await call('properties','POST',data)).json();pid=created[0]['id'];print('fixture',pid)
   assert created[0]['admin_status']=='pending','Creation must never publish directly'
   await expect(page.get_by_role('row').filter(has_text=title)).to_be_visible()
   print('check 1 ok: creation remains pending and manager list updates without reload')
   direct=await call('properties?id=eq.'+pid,'PATCH',{'admin_status':'published'},ok=False)
   assert not direct.ok,'Direct publication must fail even for an admin'
   rejected=await decision('rejected');assert not rejected.ok,'Refusal must require a reason'
   print('check 2 ok: direct publication blocked; refusal requires reason')
   tr=page.get_by_role('row').filter(has_text=title)
   await tr.get_by_role('button',name='Examiner',exact=True).click()
   await expect(page.get_by_role('button',name='Valider et publier',exact=True)).to_have_count(2)
   await page.get_by_role('button',name='Valider et publier',exact=True).filter(has=page.locator('svg')).click()
   await expect(tr.get_by_text('Publié',exact=True)).to_be_visible()
   assert (await row())['admin_status']=='published'
   print('check 3 ok: examined decision publishes and refreshes production list')
   await call('properties?id=eq.'+pid,'PATCH',{'price':26000})
   assert (await row())['admin_status']=='pending'
   anon=await c.request.get(captured['base']+'/rest/v1/properties?id=eq.'+pid,headers={'apikey':captured['headers']['apikey']})
   assert anon.ok and await anon.json()==[],await anon.text()
   await expect(tr.get_by_text('En attente',exact=True)).to_be_visible()
   print('check 4 ok: changed price removes public listing until review')
   await publish();old=(await row())['updated_at']
   await call('properties?id=eq.'+pid,'PATCH',{'description':'Description modifiée pendant la révision du bien temporaire.'})
   stale=await decision('published',version=old);assert not stale.ok,'Stale examined version must not publish'
   await publish()
   await call('property_media','POST',{'property_id':pid,'kind':'image','url':'http://localhost:8080/placeholder.svg','position':0})
   assert (await row())['admin_status']=='pending'
   await publish()
   await call('pois','POST',{'property_id':pid,'name':'Lieu test','type':'pharmacy','quartier':'Quartier test révision','latitude':14.34567,'longitude':-1.12345})
   assert (await row())['admin_status']=='pending'
   print('check 5 ok: stale decisions blocked; media and POI edits require new review')
   await publish()
   await call('property_owner_contacts','POST',{'property_id':pid,'owner_name':'Contact temporaire'})
   assert (await row())['admin_status']=='pending'
   await publish()
   await call('properties?id=eq.'+pid,'PATCH',{'admin_status':'paused'})
   assert (await row())['admin_status']=='paused'
   direct=await call('properties?id=eq.'+pid,'PATCH',{'admin_status':'published'},ok=False)
   assert not direct.ok,'A hidden listing cannot be reactivated without review'
   await call('properties?id=eq.'+pid,'PATCH',{'admin_status':'pending'})
   await call('properties?id=eq.'+pid,'PATCH',{'admin_status':'inactive'})
   assert (await row())['admin_status']=='inactive'
   await call('properties?id=eq.'+pid,'PATCH',{'admin_status':'pending'})
   print('check 6 ok: private contact change, masking and draft require review before publication')
   reject=await decision('rejected','Prix et description à vérifier.');assert reject.ok,await reject.text()
   assert (await row())['last_correction_note']=='Prix et description à vérifier.'
   hist=await (await call('property_review_history?property_id=eq.'+pid)).json()
   assert any(h['action']=='publication' and h['actor_id'] for h in hist)
   assert any(h['action']=='refus' and h['note']=='Prix et description à vérifier.' for h in hist)
   print('check 7 ok: dated history retains actor and mandatory refusal reason')
   await tr.get_by_role('button',name='Examiner',exact=True).click()
   await page.get_by_text('Historique des décisions',exact=False).click()
   await expect(page.get_by_text('Prix et description à vérifier.',exact=True)).to_have_count(2)
   await page.screenshot(path=str(OUT/'history.png'))
  except Exception:
   print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/'failure.png'));raise
  finally:
   if pid:
    await call('notifications?data->>property_id=eq.'+pid,'DELETE',ok=False)
    await call('properties?id=eq.'+pid,'DELETE')
    print('fixture removed',pid)
   await browser.close()
asyncio.run(main())
