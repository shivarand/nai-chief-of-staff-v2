import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { encryptString, decryptString, isEncrypted, loadEncryptionKey } from '../../lib/finance/crypto';

test('round trip', () => {
  const key = randomBytes(32);
  const ct = encryptString('วงเงิน 15,000,000 บาท MRR-1.5%', key);
  assert.ok(isEncrypted(ct));
  assert.ok(!ct.includes('15,000,000'));
  assert.equal(decryptString(ct, key), 'วงเงิน 15,000,000 บาท MRR-1.5%');
});

test('tamper and wrong key fail', () => {
  const key = randomBytes(32);
  const ct = encryptString('secret', key);
  assert.throws(() => decryptString(ct, randomBytes(32)));
  const parts = ct.split(':');
  parts[3] = Buffer.from('xx').toString('base64');
  assert.throws(() => decryptString(parts.join(':'), key));
  assert.throws(() => decryptString('nope', key));
});

test('key loading', () => {
  assert.equal(loadEncryptionKey({}), null);
  assert.throws(() => loadEncryptionKey({ FINANCE_ENCRYPTION_KEY: Buffer.from('short').toString('base64') }));
  const k = randomBytes(32).toString('base64');
  assert.equal(loadEncryptionKey({ FINANCE_ENCRYPTION_KEY: k })?.length, 32);
});
