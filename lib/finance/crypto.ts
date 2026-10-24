// Application-level encryption for the few finance records we keep (fact sheets, briefs).
//
// Supabase already encrypts at rest, but the service key in this app can read every
// row. Wrapping content with a key that only this deployment holds means a leaked
// database dump or a mis-scoped query shows ciphertext, not bank terms.
//
// Key: FINANCE_ENCRYPTION_KEY = 32 random bytes, base64 (generate with
//   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))").
// Format: v1:<iv b64>:<tag b64>:<ciphertext b64>, AES-256-GCM.

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const PREFIX = 'v1';

export function loadEncryptionKey(env: Record<string, string | undefined> = process.env): Buffer | null {
  const raw = env.FINANCE_ENCRYPTION_KEY;
  if (!raw) return null;
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('FINANCE_ENCRYPTION_KEY must decode to exactly 32 bytes (base64)');
  return key;
}

export function encryptString(plain: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString('base64'), tag.toString('base64'), ct.toString('base64')].join(':');
}

export function decryptString(payload: string, key: Buffer): string {
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== PREFIX) throw new Error('unrecognised ciphertext format');
  const [, ivB64, tagB64, ctB64] = parts;
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const pt = Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]);
  return pt.toString('utf8');
}

export function isEncrypted(payload: string): boolean {
  return typeof payload === 'string' && payload.startsWith(`${PREFIX}:`);
}
