import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectPdf, quoteDigitsOnPage, looksEncrypted } from '../../lib/finance/pdf';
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
