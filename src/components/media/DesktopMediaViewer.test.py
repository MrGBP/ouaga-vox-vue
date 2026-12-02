import asyncio
import subprocess
import json
from pathlib import Path
from playwright.async_api import async_playwright

async def main():
 Path('/tmp/browser/media-viewer').mkdir(parents=True, exist_ok=True)
 subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=gray:s=640x360:d=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-y', '/tmp/browser/media-viewer/sample.mp4'], check=True)
 async with async_playwright() as p:
  browser = await p.chromium.launch(headless=True)
  page = await browser.new_page(viewport={"width":1036,"height":537})
  errors=[]
  page.on('pageerror', lambda e: errors.append(str(e)))
  async def sample_video(route):
   await route.fulfill(path='/tmp/browser/media-viewer/sample.mp4', content_type='video/mp4')
  async def property_with_video(route):
   response = await route.fetch()
   data = await response.json()
   rows = data if isinstance(data, list) else [data]
   for row in rows:
    if isinstance(row, dict) and row.get('id') == '27fd197a-dbc8-46e8-abd0-60a925470b79':
     row['video_url'] = 'http://localhost:8080/__media_test.mp4'
   await route.fulfill(response=response, body=json.dumps(data))
  await page.route('**/__media_test.mp4', sample_video)
  await page.route('**/rest/v1/properties?*', property_with_video)
  await page.goto('http://localhost:8080/property/27fd197a-dbc8-46e8-abd0-60a925470b79')
  photo=page.get_by_role('button', name='Voir photo principale', exact=False)
  await photo.wait_for(timeout=60000)
  await photo.click()
  dialog=page.get_by_role('dialog')
  await dialog.wait_for()
  box=await dialog.bounding_box()
  assert box['width']==1036 and box['height']==537, box
  counter=dialog.locator('[aria-live]')
  first=await counter.inner_text()
  await page.get_by_role('button',name='Suivant',exact=True).click()
  await page.wait_for_timeout(600)
  second=await counter.inner_text()
  assert first != second, (first,second)
  await page.keyboard.press('ArrowLeft')
  await page.wait_for_timeout(600)
  assert await counter.inner_text()==first
  await page.mouse.move(750,250)
  await page.mouse.down()
  await page.mouse.move(280,250,steps=20)
  await page.mouse.up()
  await page.wait_for_timeout(800)
  assert await counter.inner_text()!=first
  await page.screenshot(path='/tmp/browser/media-viewer/photos.png')
  await page.get_by_role('button',name='Fermer',exact=True).click()
  assert await dialog.count()==0
  video=page.get_by_role('button',name='Voir la vidéo',exact=True)
  if await video.count():
   await video.click()
   await dialog.wait_for()
   active=dialog.locator('video')
   assert await active.count()==1
   assert await active.get_attribute('controls') is not None
   await active.wait_for()
   await page.wait_for_function("document.querySelector('[role=dialog] video').readyState >= 2")
   print('Video opens and loads with native controls')
   await page.screenshot(path='/tmp/browser/media-viewer/video.png')
   await page.keyboard.press('Escape')
   assert await dialog.count()==0
  print('Desktop fullscreen, buttons, keyboard, swipe and closing verified;',first,second,'errors:',errors)
  assert not errors
  await page.set_viewport_size({'width':390,'height':844})
  await page.reload()
  await page.locator('img.cursor-zoom-in,video.cursor-zoom-in').first.wait_for(timeout=60000)
  await page.locator('img.cursor-zoom-in,video.cursor-zoom-in').first.click()
  await page.get_by_role('button',name='Quitter le plein écran').wait_for()
  print('Original mobile viewer preserved')
  await browser.close()
asyncio.run(main())
