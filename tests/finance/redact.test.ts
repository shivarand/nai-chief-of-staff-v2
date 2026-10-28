import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redactIdentifiers, scrubDeep, containsIdentifier, newRedactionSalt } from '../../lib/finance/redact';

const salt = 'test-salt';

test('redacts Thai national ID in both formats', () => {
  const r = redactIdentifiers('เลขบัตร 1-2345-67890-12-3 และ 1234567890123', salt);
  assert.equal(r.counts.THAI_ID, 2);
  assert.ok(!r.text.includes('1234567890123'));
  assert.ok(!r.text.includes('1-2345-67890-12-3'));
  assert.match(r.text, /\[THAI_ID#[0-9a-f]{4}\]/);
});

test('same number gives the same token within a salt, different across salts', () => {
  const a = redactIdentifiers('บัญชี 123-4-56789-0', salt).text;
  const b = redactIdentifiers('บัญชี 123-4-56789-0', salt).text;
  const c = redactIdentifiers('บัญชี 123-4-56789-0', 'other').text;
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('redacts bank account numbers with dashes and spaces', () => {
  const r = redactIdentifiers('โอนเข้า 123-4-56789-0 หรือ 012 3 45678 9 หรือ 1234567890', salt);
  assert.equal(r.counts.ACCT + r.counts.PHONE, 3);
  assert.ok(!/\d{10}/.test(r.text.replace(/\[[A-Z_]+#[0-9a-f]{4}\]/g, '')));
});

test('leaves amounts alone', () => {
  const r = redactIdentifiers('วงเงิน 15,000,000 บาท ผ่อน 125,500.50 บาท/เดือน ดอกเบี้ย 6.25% ยอด 1500000000 บาท', salt);
  assert.equal(r.total, 0, JSON.stringify(r));
  assert.ok(r.text.includes('15,000,000'));
  assert.ok(r.text.includes('1500000000 บาท'));
});

test('redacts phone numbers and emails', () => {
  const r = redactIdentifiers('ติดต่อ 081-234-5678 หรือ 02 123 4567 หรือ +66 81 234 5678 อีเมล rm@bank.co.th', salt);
  assert.equal(r.counts.EMAIL, 1);
  assert.ok(r.counts.PHONE >= 2, JSON.stringify(r.counts));
  assert.ok(!r.text.includes('rm@bank.co.th'));
  assert.ok(!r.text.includes('081-234-5678'));
});

test('redacts card numbers', () => {
  const r = redactIdentifiers('บัตร 4111 1111 1111 1111', salt);
  assert.equal(r.counts.CARD, 1);
});

test('keeps short references and years', () => {
  const r = redactIdentifiers('สัญญาเลขที่ 2026/0456 ลงวันที่ 9 มิถุนายน 2569 ปี 2026', salt);
  assert.equal(r.total, 0);
});

test('scrubDeep walks structured output', () => {
  const counter = { total: 0 };
  const out = scrubDeep({ a: 'acct 123-4-56789-0', b: ['x', { c: 'id 1234567890123' }], n: 5 }, salt, counter);
  assert.equal(counter.total, 2);
  assert.ok(!JSON.stringify(out).includes('56789'));
  assert.equal((out as { n: number }).n, 5);
});

test('containsIdentifier and salt generation', () => {
  assert.equal(containsIdentifier('ยอด 1,000 บาท'), false);
  assert.equal(containsIdentifier('บัญชี 1234567890'), true);
  assert.notEqual(newRedactionSalt(), newRedactionSalt());
});

test('Thai numerals, dotted accounts and grouped numbers next to currency words', () => {
  const a = redactIdentifiers('เลขบัตร ๑-๒๓๔๕-๖๗๘๙๐-๑๒-๓', salt);
  assert.equal(a.counts.THAI_ID, 1, JSON.stringify(a));
  const b = redactIdentifiers('บัญชี 123.4.56789.0 และ 123-4-56789-0 บาท', salt);
  assert.equal(b.counts.ACCT, 2, JSON.stringify(b));
  // a bare digit run followed by a currency word stays (it is an amount)
  const c = redactIdentifiers('ยอด 1500000000 บาท', salt);
  assert.equal(c.total, 0);
  // Thai-digit amounts are normalised but not redacted
  const d = redactIdentifiers('วงเงิน ๑๕,๐๐๐,๐๐๐ บาท', salt);
  assert.equal(d.total, 0);
  assert.ok(d.text.includes('15,000,000'));
});

test('redacts landlines written 0-2xxx-xxxx and 0 2xxx xxxx', () => {
  const r = redactIdentifiers('โทร 0-2123-4567 หรือ 0 2123 4567 หรือ 0-81-234-5678', salt);
  assert.equal(r.counts.PHONE, 3, JSON.stringify(r));
  assert.ok(!r.text.includes('2123'));
});
