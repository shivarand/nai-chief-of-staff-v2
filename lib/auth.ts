import { timingSafeEqual } from 'crypto';

/** Constant-time bearer check that fails closed when the secret is not configured. */
export function bearerMatches(authorizationHeader: string | null, secret: string | undefined): boolean {
  if (!secret) return false;
  const given = (authorizationHeader || '').startsWith('Bearer ') ? (authorizationHeader || '').slice(7) : '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
