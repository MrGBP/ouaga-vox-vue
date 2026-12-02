"""Signed-in UI download regression with a synthetic receipt, no production receipt created."""
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

OUT = Path('/tmp/browser/receipt-download')
ID = '00000000-0000-4000-8000-000000000001'
RECEIPT = {'id': ID, 'receipt_number': 'ACK-TEST-PDF', 'kind': 'payment_ack', 'version': 1,
           'reservation_id': ID, 'issued_at': '2026-12-02T12:00:00Z', 'content': {
               'platform': 'SapSapHouse', 'document_title': 'Accusé de paiement',
               'status_label': 'JUSTIFICATIF DE PAIEMENT SIMULÉ — MODE TEST',
               'client_name': 'Client de vérification', 'client_phone': '70000000',
               'property_title': 'Logement de vérification', 'quartier': 'Zogona', 'city': 'Ouagadougou',
               'check_in': '2026-12-03', 'check_out': '2026-12-04', 'nights': 1,
               'subtotal': 10000, 'total': 9000, 'discount': 1000, 'transaction_ref': 'TEST-PDF',
               'operator_name': 'Orange Money', 'payment_status': 'simulated_validated'}}


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await signed_in_context(browser, viewport={'width': 1036, 'height': 537})
        async def receipts(route):
            is_single = 'id=eq.' in route.request.url
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(RECEIPT if is_single else [RECEIPT]))
        await context.route('**/rest/v1/receipts?*', receipts)
        page = await context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        # Exercise the real payment panel with simulated API results: never issue
        # an immutable production receipt just to test a new browser tab.
        async def payment_rpc(route):
            if 'initiate_simulated_payment' in route.request.url:
                data = {'id': ID, 'amount': 9000, 'receiver_number': '57976660', 'transaction_ref': 'TEST-PDF'}
            else:
                data = {'status': 'validated', 'payment_id': ID, 'receipt_id': ID}
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
        await context.route('**/rest/v1/rpc/initiate_simulated_payment', payment_rpc)
        await context.route('**/rest/v1/rpc/confirm_simulated_payment', payment_rpc)
        await page.goto('http://localhost:8080/mon-compte', wait_until='domcontentloaded')
        await page.wait_for_timeout(1500)
        await page.evaluate('''async(id)=>{
          const React=await import('/node_modules/.vite/deps/react.js');
          const {createRoot}=await import('/node_modules/.vite/deps/react-dom_client.js');
          const {default:Panel}=await import('/src/components/payment/SimulatedPaymentPanel.tsx');
          const {BrowserRouter}=await import('/node_modules/.vite/deps/react-router-dom.js');
          const host=document.createElement('div'); document.body.replaceChildren(host);
          createRoot(host).render(React.createElement(BrowserRouter,null,React.createElement(Panel,{stay:{id,confirmation_number:'TEST',total_price:9000,hold_expires_at:new Date(Date.now()+600000).toISOString(),property_title:'Logement de vérification'},defaultPhone:'70000000'})));
        }''', ID)
        await page.get_by_role('button', name='Préparer le paiement simulé').click()
        await page.get_by_role('button', name='Simuler le transfert').click()
        await page.get_by_role('textbox', name='Code de test').fill('123456')
        async with context.expect_page() as new_tab:
            await page.get_by_role('button', name='Valider le paiement simulé').click()
        receipt_page = await new_tab.value
        await receipt_page.wait_for_url(f'**/recu/{ID}?standalone=1')
        await receipt_page.get_by_role('button', name='Télécharger le reçu PDF').wait_for()
        await receipt_page.close()
        print('PASS: payment panel automatically opens receipt-only tab (simulated API results)')
        await page.goto(f'http://localhost:8080/recu/{ID}?standalone=1', wait_until='domcontentloaded')
        download_button = page.get_by_role('button', name='Télécharger le reçu PDF')
        await download_button.wait_for()
        await page.wait_for_function("document.querySelector('button[aria-label=\"Télécharger le reçu PDF\"]')?.disabled === false")
        assert await page.get_by_role('button', name='Mes séjours').count() == 0
        async with page.expect_download() as pending:
            await download_button.click()
        download = await pending.value
        path = OUT / download.suggested_filename
        await download.save_as(path)
        assert path.suffix == '.pdf' and path.read_bytes().startswith(b'%PDF-')
        await page.evaluate('window.print=()=>{window.__printed=true}')
        await page.get_by_role('button', name='Imprimer le reçu').click()
        assert await page.evaluate('window.__printed')
        await page.screenshot(path=str(OUT / 'receipt.png'))
        assert not errors, errors
        print('PASS: standalone receipt, real PDF download, print invoked; synthetic receipt only')
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())