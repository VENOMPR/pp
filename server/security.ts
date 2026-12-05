import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

// Ephemeral fallback ensures local dev works without manual secret setup while never hardcoding secrets.
const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : RUNTIME_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;

  const expectedBuffer = Buffer.from(hexHash, 'hex');
  const actualBuffer = crypto.scryptSync(password, salt, 64);
  if (expectedBuffer.length !== actualBuffer.length) return false;

  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

export function generateVerificationSecret(): {
  code: string;
  salt: string;
  hash: string;
} {
  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashSecretWithSalt(code, salt);
  return { code, salt, hash };
}

export function hashSecretWithSalt(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 32).toString('hex');
}

export function verifySecretWithSalt(
  secret: string,
  salt: string,
  expectedHash: string
): boolean {
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  const actualBuf = crypto.scryptSync(secret, salt, 32);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createIdentifierFingerprint(rawDigits: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(rawDigits)
    .digest('hex')
    .slice(0, 24);
}

export function signPayload<T extends object>(payload: T): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySignedPayload<T extends object>(token: string | undefined): T | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;

  const expectedSignature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedSignature, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
    return parsed;
  } catch {
    return null;
  }
}

export function setAuthCookie(
  res: Response,
  name: string,
  value: string,
  maxAgeSeconds: number
): void {
  const cookieParts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.append('Set-Cookie', cookieParts.join('; '));
}

export function clearAuthCookie(res: Response, name: string): void {
  const cookieParts = [
    `${name}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.append('Set-Cookie', cookieParts.join('; '));
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function verifyCsrfAndOrigin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  const customHeader = req.get('X-Requested-With');
  const origin = req.get('Origin');
  const host = req.get('X-Forwarded-Host') || req.get('Host');

  let originMatchesHost = false;
  if (origin && host) {
    try {
      const parsedOrigin = new URL(origin);
      originMatchesHost = parsedOrigin.host === host;
    } catch {
      originMatchesHost = false;
    }
  }

  if (customHeader === 'XMLHttpRequest' || originMatchesHost) {
    next();
    return;
  }

  // Allow non-browser server-to-server tests only when Origin header is absent and custom CSRF header is provided
  if (!origin && customHeader === 'XMLHttpRequest') {
    next();
    return;
  }

  res.status(403).json({
    error: 'The request failed the origin check.',
  });
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  public check(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
    const windowStart = now - windowMs;
    const existing = this.buckets.get(key) ?? [];
    const recent = existing.filter((ts) => ts > windowStart);

    if (recent.length >= limit) {
      const oldest = recent[0] ?? now;
      this.buckets.set(key, recent);
      return {
        allowed: false,
        remaining: 0,
        resetAt: oldest + windowMs,
      };
    }

    recent.push(now);
    this.buckets.set(key, recent);

    if (this.buckets.size > 5000) {
      this.prune(windowMs, now);
    }

    return {
      allowed: true,
      remaining: Math.max(0, limit - recent.length),
      resetAt: now + windowMs,
    };
  }

  public prune(windowMs: number, now = Date.now()): void {
    const cutoff = now - windowMs;
    for (const [k, timestamps] of this.buckets.entries()) {
      const valid = timestamps.filter((ts) => ts > cutoff);
      if (valid.length === 0) {
        this.buckets.delete(k);
      } else {
        this.buckets.set(k, valid);
      }
    }
  }
}

export const globalRateLimiter = new SlidingWindowRateLimiter();
