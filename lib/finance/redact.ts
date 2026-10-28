// Identifier redaction for sensitive finance text.
//
// Two jobs:
//   1. redactIdentifiers(): run on text BEFORE it goes to the model, to Supabase, or to
//      LINE. Replaces bank account numbers, Thai national ID numbers, card numbers,
//      phone numbers and e-mail addresses with stable per-run tokens such as
//      [ACCT#3f9a]. The token is a short hash, so two different accounts stay
//      distinguishable inside one run but the number itself never leaves the process.
//   2. scrubModelOutput(): the same pass over anything the model produced, as a
//      belt-and-braces check before storing or sending it. The house rule is that
//      account and ID numbers are never written into any stored record.
//
// Amounts are left alone: Thai amounts carry commas or decimals (1,500,000.00) and
// the ID patterns below only match unbroken digit groups in identifier shapes. A bare
// 10+ digit number that is really an amount is guarded by the currency words around it.

import { createHash, randomBytes } from 'crypto';

export type IdentifierKind = 'EMAIL' | 'THAI_ID' | 'CARD' | 'PHONE' | 'ACCT';

export interface RedactionResult {
  text: string;
  counts: Record<IdentifierKind, number>;
  total: number;
}

const CURRENCY_AFTER = /^\s*(?:บาท|baht|thb|฿|%|ล้าน|million|m\b|k\b)/i;
const CURRENCY_BEFORE = /(?:฿|thb|baht|บาท|จำนวน|amount|total|รวม)\s*$/i;

function token(kind: IdentifierKind, raw: string, salt: string): string {
  const digits = raw.replace(/\D/g, '');
  const h = createHash('sha256').update(`${salt}:${kind}:${digits || raw.toLowerCase()}`).digest('hex').slice(0, 4);
  return `[${kind}#${h}]`;
}

export function newRedactionSalt(): string {
  return randomBytes(16).toString('hex');
}

interface Rule {
  kind: IdentifierKind;
  pattern: RegExp;
  /** Return false to leave this match alone. */
  accept?: (match: string, before: string, after: string) => boolean;
}

const RULES: Rule[] = [
  { kind: 'EMAIL', pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  // Thai national ID: 13 digits, usually 1-2345-67890-12-3 (dots seen on some forms)
  { kind: 'THAI_ID', pattern: /(?<!\d)\d[- .]?\d{4}[- .]?\d{5}[- .]?\d{2}[- .]?\d(?!\d)/g },
  // Thai bank account in the common 3-1-5-1 layout with dots, e.g. 123.4.56789.0
  { kind: 'ACCT', pattern: /(?<![\d.,])\d{3}\.\d\.\d{5}\.\d(?![\d.,])/g },
  // Payment card: 16 digits in groups of 4
  { kind: 'CARD', pattern: /(?<!\d)(?:\d{4}[- ]){3}\d{4}(?!\d)/g },
  // Thai phone: mobile 06/08/09 + 8 digits, landline 02-07 + 7 digits, optional +66.
  // The leading 0 may be separated from the area code ("0-2123-4567", "0 2123 4567").
  {
    kind: 'PHONE',
    pattern: /(?<![\d+])(?:\+66[- ]?|0[- ]?)(?:[689]\d[- ]?\d{3}[- ]?\d{4}|[2-7][- ]?\d{3}[- ]?\d{4})(?!\d)/g,
  },
  // Bank account / contract / reference numbers: 10–15 digits, optional dashes or spaces
  {
    kind: 'ACCT',
    pattern: /(?<![\d.,])\d(?:[- ]?\d){9,14}(?![\d.,])/g,
    // A grouped number (dashes/spaces) next to a currency word is still an account; only a bare
    // digit run gets the benefit of the doubt as an amount.
    accept: (m, before, after) => /[- ]/.test(m) || (!CURRENCY_AFTER.test(after) && !CURRENCY_BEFORE.test(before)),
  },
];

const THAI_DIGITS = /[\u0E50-\u0E59]/g;

/** Thai numerals (๐-๙) become ASCII so the patterns below see them. */
export function normalizeThaiDigits(text: string): string {
  return (text ?? '').replace(THAI_DIGITS, (d) => String(d.charCodeAt(0) - 0x0e50));
}

export function redactIdentifiers(text: string, salt: string): RedactionResult {
  const counts: Record<IdentifierKind, number> = { EMAIL: 0, THAI_ID: 0, CARD: 0, PHONE: 0, ACCT: 0 };
  let out = normalizeThaiDigits(text ?? '');
  for (const rule of RULES) {
    out = out.replace(rule.pattern, (match: string, offset: number, whole: string) => {
      const before = whole.slice(Math.max(0, offset - 12), offset);
      const after = whole.slice(offset + match.length, offset + match.length + 12);
      if (rule.accept && !rule.accept(match, before, after)) return match;
      counts[rule.kind] += 1;
      return token(rule.kind, match, salt);
    });
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { text: out, counts, total };
}

/** Same pass over model output. Uses its own salt so tokens are not linkable to the input tokens. */
export function scrubModelOutput(text: string): RedactionResult {
  return redactIdentifiers(text, newRedactionSalt());
}

/** True when the text still carries something that looks like an account, ID, card or phone number. */
export function containsIdentifier(text: string): boolean {
  return redactIdentifiers(text, 'probe').total > 0;
}

/** Recursively scrub every string inside a JSON-like value (used on structured model outputs). */
export function scrubDeep<T>(value: T, salt: string, counter?: { total: number }): T {
  if (typeof value === 'string') {
    const r = redactIdentifiers(value, salt);
    if (counter) counter.total += r.total;
    return r.text as unknown as T;
  }
  if (Array.isArray(value)) return value.map((v) => scrubDeep(v, salt, counter)) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = scrubDeep(v, salt, counter);
    return out as T;
  }
  return value;
}

export function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}
