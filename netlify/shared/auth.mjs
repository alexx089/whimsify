import crypto from 'node:crypto';

const COOKIE_NAME = 'whimsy_admin_session';
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || '';
}

export function isAdminConfigured() {
  return Boolean(getAdminPassword().trim());
}

function getSigningKey() {
  const secretOverride = process.env.ADMIN_SESSION_SECRET;
  if (secretOverride && secretOverride.trim()) {
    return secretOverride.trim();
  }
  const adminPassword = getAdminPassword();
  return crypto
    .createHash('sha256')
    .update(`whimsy-session-secret::${adminPassword}`)
    .digest('hex');
}

export function verifyPassword(submittedPassword) {
  const expected = getAdminPassword();
  if (!expected || typeof submittedPassword !== 'string') {
    return false;
  }

  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  const submittedHash = crypto.createHash('sha256').update(submittedPassword).digest();
  return crypto.timingSafeEqual(expectedHash, submittedHash);
}

export function createSessionToken() {
  const now = Date.now();
  const payload = {
    role: 'admin',
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningKey())
    .update(payloadB64)
    .digest('base64url');

  return {
    token: `${payloadB64}.${signature}`,
    expiresAt: payload.exp,
  };
}

export function verifySessionToken(token) {
  if (!isAdminConfigured() || !token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payloadB64)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf8');
  const sigBufB = Buffer.from(expectedSig, 'utf8');
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (payload?.role !== 'admin' || typeof payload?.exp !== 'number') {
      return null;
    }
    if (Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

export function extractSessionFromRequest(req) {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    const verified = verifySessionToken(bearerToken);
    if (verified) return verified;
  }

  const cookieHeader = req.headers.get('cookie');
  const cookies = parseCookies(cookieHeader);
  const cookieToken = cookies[COOKIE_NAME];
  return verifySessionToken(cookieToken);
}

function isSecureRequest(req) {
  const forwardedProto = req.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim() === 'https';
  }
  try {
    return new URL(req.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildSessionCookie(req, token) {
  const maxAge = Math.floor(TOKEN_TTL_MS / 1000);
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secureFlag}`;
}

export function buildClearSessionCookie(req) {
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag}`;
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}
