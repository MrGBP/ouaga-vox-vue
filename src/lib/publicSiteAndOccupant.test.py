"""Lots 4, 6, 8 regression. Creates one contact request, one page edit and one booking hold; prints their ids for cleanup."""
import asyncio,re,uuid
from datetime import datetime,timedelta
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/lots468');expect.set_options(timeout=15_000)
B='http://localhost:8080';PID='de94483e-d3a5-4a2b-a9fc-c4dc9e757fbf';TAG=str(uuid.uuid4())[:6]
AUTO='Villa meublée · 3 chambres · Achimota, Tantra Hill'
async def select_dates(page):
    dialog=page.get_by_role('dialog',name='Réserver ce bien')
    for _ in range(6):
        dates={}
        for button in await dialog.get_by_role('button').all():
            label=await button.get_attribute('aria-label')
            if label and re.fullmatch(r'\d{2}/\d{2}/\d{4}',label) and await button.is_enabled(): dates[datetime.strptime(label,'%d/%m/%Y')]=label
        for day in sorted(dates):
            if day>datetime.now()+timedelta(days=20) and day+timedelta(days=1) in dates:
                await dialog.get_by_role('button',name=dates[day],exact=True).click()
                await dialog.get_by_role('button',name=dates[day+timedelta(days=1)],exact=True).click();return
        await dialog.get_by_role('button',name='Mois suivant',exact=True).click()
    raise AssertionError('no dates')
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  c=await signed_in_context(b,viewport={'width':1280,'height':1800})
  page=await c.new_page();page.on('pageerror',lambda e:print('PAGEERROR',e))
  page.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
  try:
   # 1 cookies + footer
   await page.goto(B+'/',wait_until='domcontentloaded')
   banner=page.get_by_role('dialog',name='Choix des cookies')
   await expect(banner).to_be_visible()
   for n in ['Accepter','Refuser','Personnaliser']: await expect(banner.get_by_role('button',name=n,exact=True)).to_be_visible()
   sizes=[await banner.get_by_role('button',name=n,exact=True).bounding_box() for n in ['Accepter','Refuser','Personnaliser']]
   assert len({(round(s['width']),round(s['height'])) for s in sizes})==1,sizes
   await banner.screenshot(path=str(OUT/'cookies.png'))
   await banner.get_by_role('button',name='Refuser',exact=True).click()
   await expect(banner).to_be_hidden()
   await page.reload(wait_until='domcontentloaded')
   footer=page.get_by_role('contentinfo')
   await expect(footer.get_by_role('link',name='Contact',exact=True)).to_be_visible()
   await expect(banner).to_be_hidden()
   for h in ['SapSapHouse','Voyageurs','Propriétaires','Informations légales']: await expect(footer.get_by_role('heading',name=h,exact=True)).to_be_visible()
   for l in ['Rechercher un logement','Remboursement et annulation','Publier mon bien','Mentions légales']: await expect(footer.get_by_role('link',name=l,exact=True)).to_be_visible()
   await expect(footer.get_by_role('link',name='À propos',exact=True)).to_have_count(0)
   await expect(footer.get_by_text('+226 50 44 25 95')).to_be_visible()
   await expect(footer.get_by_role('link',name='Écrire sur WhatsApp',exact=True)).to_have_attribute('href',re.compile(r'wa\.me/22650442595'))
   await footer.get_by_role('button',name='Gérer mes cookies',exact=True).click()
   await expect(banner.get_by_role('switch',name="Mesure d'audience",exact=True)).not_to_be_checked()
   await banner.get_by_role('button',name='Refuser',exact=True).click()
   await footer.screenshot(path=str(OUT/'footer.png'))
   print('check 1 ok: cookie banner 3 equal buttons, refusal kept after reload, reopen from footer; footer 4 columns, real contacts, no draft link')
   # 2 static pages
   await page.goto(B+'/remboursement-annulation',wait_until='domcontentloaded')
   for t in ['100 %','50 %','Aucun remboursement']: await expect(page.get_by_role('cell',name=re.compile('^'+re.escape(t)))).to_be_visible()
   await expect(page.get_by_role('link',name='Écrire sur WhatsApp',exact=True).first).to_have_attribute('href',re.compile('22650442595'))
   await page.goto(B+'/mentions-legales',wait_until='domcontentloaded')
   await expect(page.get_by_text('SapSapHouse SARL',exact=True)).to_be_visible()
   await expect(page.get_by_text('Nikiéma André Marie',exact=True)).to_be_visible()
   await expect(page.get_by_text('RCCM',exact=True)).to_have_count(0)
   await page.goto(B+'/page/a-propos',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='404',exact=True)).to_be_visible()
   print('check 2 ok: cancellation table, legal notice without empty fields, draft page not reachable')
   # 3 contact form -> admin
   await page.goto(B+'/contact?sujet=Paiement',wait_until='domcontentloaded')
   send=page.get_by_role('button',name='Envoyer ma demande',exact=True)
   await send.click()
   await expect(page.get_by_text('Indiquez votre nom.',exact=True)).to_be_visible()
   await expect(page.get_by_text('Votre message doit contenir au moins 10 caractères.',exact=True)).to_be_visible()
   await page.get_by_label('Nom *',exact=True).fill('Test contact '+TAG)
   await page.get_by_label('Téléphone *',exact=True).fill('+226 71 '+str(int(TAG,16)%900000+100000))
   await page.get_by_label('Référence du bien (facultatif)',exact=True).fill('bn-1012')
   await page.get_by_label('Message *',exact=True).fill('Message de vérification automatique '+TAG)
   await send.click()
   await expect(page.get_by_role('heading',name='Votre demande est enregistrée',exact=True)).to_be_visible()
   ticket=(await page.get_by_text(re.compile(r'^D-\d{5}$')).inner_text()).strip();print('TICKET',ticket)
   await page.screenshot(path=str(OUT/'contact.png'))
   await page.goto(B+'/admin/demandes?q='+ticket,wait_until='domcontentloaded')
   row=page.get_by_role('listitem').filter(has_text=ticket)
   await expect(row).to_contain_text('Test contact '+TAG);await expect(row).to_contain_text('Paiement');await expect(row).to_contain_text('BN-1012');await expect(row).to_contain_text('Nouveau')
   await row.get_by_role('button',name='Marquer « En cours »',exact=True).click()
   await expect(row.get_by_role('button',name='Marquer « Nouveau »',exact=True)).to_be_visible()
   await page.goto(B+'/admin/notifications',wait_until='domcontentloaded')
   await expect(page.get_by_text('Nouvelle demande de contact '+ticket).first).to_be_visible()
   print('check 3 ok: contact validation, ticket number, admin inbox with status change and notification')
   # 4 pages admin: publish -> footer link -> public page -> back to draft
   await page.goto(B+'/admin/pages?page=a-propos',wait_until='domcontentloaded')
   await page.get_by_label('Contenu',exact=True).fill('')
   await expect(page.get_by_role('button',name='Publier',exact=True)).to_be_disabled()
   await page.get_by_label('Contenu',exact=True).fill('## Notre mission\nTexte de test '+TAG+'\n\n- point un\n- point **deux**')
   await page.get_by_role('button',name='Publier',exact=True).click()
   await expect(page.get_by_role('button',name='Enregistrer et garder publiée',exact=True)).to_be_visible()
   await page.goto(B+'/contact',wait_until='domcontentloaded')
   await page.get_by_role('contentinfo').get_by_role('link',name='À propos',exact=True).click()
   await expect(page.get_by_role('heading',name='Notre mission',exact=True)).to_be_visible()
   await expect(page.get_by_text('Texte de test '+TAG)).to_be_visible()
   await page.goto(B+'/admin/pages?page=a-propos',wait_until='domcontentloaded')
   await page.get_by_role('button',name='Repasser en brouillon',exact=True).click()
   await expect(page.get_by_role('button',name='Publier',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name='Reprendre',exact=True).first).to_be_visible()
   await page.goto(B+'/page/a-propos',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='404',exact=True)).to_be_visible()
   print('check 4 ok: page published from admin appears in footer and public; back to draft hides it; versions kept')
   # 5 short link + detail title + cards
   await page.goto(B+'/b/bn1012',wait_until='domcontentloaded')
   await expect(page).to_have_url(re.compile('/bien/'+PID))
   await expect(page.get_by_role('heading',name=AUTO,exact=True,level=1)).to_be_visible()
   await expect(page.get_by_text('Achimota, Tantra Hill, Accra').first).to_be_visible()
   await expect(page.get_by_role('link',name='Remboursement et annulation',exact=True).first).to_be_visible()
   await page.screenshot(path=str(OUT/'detail.png'))
   await page.goto(B+'/b/zz-999999',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='404',exact=True)).to_be_visible()
   await page.goto(B+'/resultats',wait_until='domcontentloaded')
   await expect(page.get_by_text('Vérifié',exact=True).first).to_be_visible()
   heights=await page.evaluate("()=>[...document.querySelectorAll('h3')].map(h=>h.closest('.group,.flex.gap-4,article')).filter(Boolean).map(e=>Math.round(e.getBoundingClientRect().height))")
   titles=await page.locator('h3').all_inner_texts()
   print('card heights',sorted(set(heights)),'n',len(heights));print('titles',titles[:4])
   assert len(heights)>=2 and max(heights)-min(heights)<=1,heights
   assert all(' · ' in t for t in titles[:6]),titles[:6]
   await page.screenshot(path=str(OUT/'results.png'))
   print('check 5 ok: short link opens the listing, unknown reference is 404, generated titles, verified badge, equal card heights')
   # 6 booking for someone else
   await page.goto(B+'/bien/'+PID,wait_until='domcontentloaded')
   await page.get_by_role('button',name=re.compile(r'Réserver ·')).last.click()
   dialog=page.get_by_role('dialog',name='Réserver ce bien')
   await select_dates(page)
   await dialog.get_by_role('button',name='Continuer',exact=True).click()
   await dialog.get_by_role('radio',name='Une autre personne',exact=True).click()
   await dialog.get_by_role('button',name='Continuer',exact=True).click()
   await expect(page.get_by_text('Indiquez le nom de la personne qui séjourne.').first).to_be_visible()
   await dialog.get_by_label('Nom de la personne qui séjourne',exact=True).fill('Proche Test '+TAG)
   await dialog.get_by_label('Téléphone de la personne qui séjourne',exact=True).fill('+226 70 44 55 66')
   await dialog.get_by_label('Lien avec vous',exact=True).fill('Sœur')
   await dialog.get_by_role('button',name='Continuer',exact=True).click()
   await expect(dialog.get_by_text('Proche Test '+TAG,exact=True)).to_be_visible()
   await expect(dialog.get_by_text('Réservé par',exact=True)).to_be_visible()
   await expect(dialog.get_by_text('La personne qui séjourne devra présenter une pièce d’identité à son arrivée.',exact=True)).to_be_visible()
   await dialog.screenshot(path=str(OUT/'booking.png'))
   await dialog.get_by_role('button',name='Réserver et passer au paiement',exact=True).click()
   await expect(page.get_by_role('heading',name='Paiement Mobile Money',exact=True)).to_be_visible()
   await page.goto(B+'/mon-compte?tab=sejours',wait_until='domcontentloaded')
   await expect(page.get_by_text('Proche Test '+TAG+' (+226 70 44 55 66)').first).to_be_visible()
   await page.get_by_role('button',name='Modifier la personne qui séjourne',exact=True).first.click()
   d=page.get_by_role('dialog',name='Personne qui séjourne')
   await expect(d.get_by_label('Nom de la personne qui séjourne',exact=True)).to_have_value('Proche Test '+TAG)
   await d.get_by_role('radio',name='Moi',exact=True).click()
   await d.get_by_role('button',name='Enregistrer',exact=True).click()
   await expect(d).to_be_hidden()
   await expect(page.get_by_text('Proche Test '+TAG+' (+226 70 44 55 66)')).to_have_count(0)
   print('check 6 ok: booking for someone else validated, summary shows occupant + payer + ID reminder, saved, changed back in Mes séjours')
  except Exception:
   print('FAILED',page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/'failure.png'));raise
  finally: await b.close()
asyncio.run(main())
