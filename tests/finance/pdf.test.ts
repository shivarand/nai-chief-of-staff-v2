import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectPdf, quoteDigitsOnPage, quoteDigitsOnPageAny, hasSubstantialTextLayer, looksEncrypted } from '../../lib/finance/pdf';
import { makeSimplePdf, SYNTHETIC_APPROVAL_PAGES } from './helpers/pdf';

test('inspectPdf reports pages and text layer', async () => {
  const pdf = makeSimplePdf(SYNTHETIC_APPROVAL_PAGES);
  const info = await inspectPdf(pdf);
  assert.ok(info);
  assert.equal(info!.pages, 3);
  assert.equal(info!.encrypted, false);
  assert.equal(info!.pagesWithText, 3);
  assert.ok(info!.pageTexts[0].includes('15,000,000'));
});

test('inspectPdf degrades gracefully on garbage', async () => {
  const info = await inspectPdf(Buffer.from('%PDF-1.4 this is not really a pdf'));
  assert.ok(info === null || info.pages === 0);
  assert.equal(looksEncrypted(Buffer.from('%PDF-1.4\n1 0 obj << /Encrypt 5 0 R >> endobj')), true);
  assert.equal(looksEncrypted(makeSimplePdf([['x']])), false);
});

test('quoteDigitsOnPage', () => {
  const page = 'Facility 1 Term Loan Limit 15,000,000 THB Tenor 84 months Interest MRR - 1.00%';
  assert.equal(quoteDigitsOnPage('วงเงิน 15,000,000 บาท 84 งวด', page), true);
  assert.equal(quoteDigitsOnPage('วงเงิน 16,000,000 บาท', page), false);
  assert.equal(quoteDigitsOnPage('ไม่มีตัวเลขในนี้', page), null);
  assert.equal(quoteDigitsOnPage('15,000,000', ''), null);
  assert.equal(quoteDigitsOnPage('15,000,000', undefined), null);
});

test('quoteDigitsOnPageAny: gate-grade check only on a substantial text layer, fails only when nothing matches', () => {
  const header = 'DEMO BANK  Page 1 of 3  Ref 2569/0456'; // a stamped scan with an OCR header only
  assert.equal(hasSubstantialTextLayer(header), false);
  assert.equal(quoteDigitsOnPageAny('วงเงิน 15,000,000 บาท', header), null);
  const full = 'Facility 1 Term Loan Limit 15,000,000 THB Tenor 84 months Interest MRR - 1.00% Installment 215,000 THB per month. '.repeat(3);
  assert.equal(hasSubstantialTextLayer(full), true);
  assert.equal(quoteDigitsOnPageAny('วงเงิน 15,000,000 บาท 999 งวด', full), true); // one figure found is enough for the gate
  assert.equal(quoteDigitsOnPageAny('วงเงิน 16,000,000 บาท 999 งวด', full), false); // nothing found → fabricated quote
  assert.equal(quoteDigitsOnPageAny('no digits here', full), null);
});

test('inspectPdf normalises Thai numerals on the text layer', async () => {
  const pdf = makeSimplePdf([['Limit 15,000,000 THB']]);
  const info = await inspectPdf(pdf);
  assert.ok(info && info.pageTexts[0].includes('15,000,000'));
});
