import { test, expect } from 'bun:test';
import { PDFDocument } from 'pdf-lib';
import { buildReceiptPdf } from './receiptPdf';

test('Receipt export is a real PDF built from the immutable issued content', async () => {
  const receipt = { receipt_number: 'ACK-TEST', version: 1, issued_at: '2026-12-02T12:00:00Z', kind: 'payment_ack', content: { property_title: 'Maison test', nights: 1, total: 9000, subtotal: 10000, discount: 1000, price_detail: { detail: [] } } };
  const bytes = await buildReceiptPdf(receipt);
  expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getTitle()).toBe('SapSapHouse - ACK-TEST');
  expect(pdf.getPageCount()).toBe(1);
});

test('Long stay receipt creates extra pages rather than clipping nightly prices', async () => {
  const detail = Array.from({ length: 90 }, (_, i) => ({ date: `Nuit ${i + 1}`, price: 9000 }));
  const bytes = await buildReceiptPdf({ receipt_number: 'ACK-LONG', version: 1, issued_at: '2026-12-02T12:00:00Z', kind: 'payment_ack', content: { price_detail: { detail }, nights: 90, total: 810000 } });
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getPageCount()).toBeGreaterThan(1);
});