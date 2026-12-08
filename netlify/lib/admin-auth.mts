/**
 * Password login for the /admin website assistant.
 *
 * Netlify environment variables:
 *   ADMIN_PASSWORD        the password staff type to sign in (use a long passphrase)
 *   ADMIN_SESSION_SECRET  a long random string used to sign the login cookie
 *                         (changing it signs everyone out)
 *
 * After a correct password, the browser gets an HttpOnly cookie holding an
 * expiry time and an HMAC signature. No database is needed.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'gbm_admin';
const LIFETIME_SECONDS = 12 * 60 * 60; // 12 hours

function secret(): string {
  const s = process.env.ADMIN_SESSION_SECRET ?? '';
  if (s.length < 32) throw new Error('ADMIN_SESSION_SECRET must be set to at least 32 characters.');
  return s;
}

function sign(value: string): string {
  return createHmac('sha256', secret()).update(value).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Compare a typed password with ADMIN_PASSWORD without leaking timing. */
export function passwordMatches(typed: string): boolean {
  const real = process.env.ADMIN_PASSWORD ?? '';
  if (real.length < 12) throw new Error('ADMIN_PASSWORD must be set to at least 12 characters.');
  // Hash both so the comparison is constant-length.
  const h = (s: string) => createHmac('sha256', 'pw').update(s).digest('hex');
  return safeEqual(h(typed), h(real));
}

/** Set-Cookie header value for a fresh login. */
export function loginCookie(): string {
  const expires = Math.floor(Date.now() / 1000) + LIFETIME_SECONDS;
  const value = `${expires}.${sign(String(expires))}`;
  return `${COOKIE}=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${LIFETIME_SECONDS}`;
}

export function logoutCookie(): string {
  return `${COOKIE}=; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

/** True when the request carries a valid, unexpired login cookie. */
export function isSignedIn(req: Request): boolean {
  const cookie = req.headers.get('cookie') ?? '';
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!match) return false;
  const [expires, signature] = match[1].split('.');
  if (!expires || !signature) return false;
  if (Number(expires) < Date.now() / 1000) return false;
  try {
    return safeEqual(signature, sign(expires));
  } catch {
    return false;
  }
}

/**
 * Basic cross-site protection for state-changing requests: the browser must
 * send JSON from this same site.
 */
export function sameSiteJson(req: Request): boolean {
  if (req.method === 'GET') return true;
  const origin = req.headers.get('origin');
  const host = new URL(req.url).host;
  const typeOk = (req.headers.get('content-type') ?? '').startsWith('application/json');
  return typeOk && (!origin || new URL(origin).host === host);
}
