import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';

export const SESSION_COOKIE_NAME = 'kamal_session';
export const OAUTH_STATE_COOKIE_NAME = 'kamal_oauth_state';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  expiresAt: number;
  rememberMe: boolean;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createOpaqueToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function computeSessionExpiry(rememberMe: boolean): number {
  return Date.now() + (rememberMe ? SESSION_TTL_MS * 4 : SESSION_TTL_MS);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function extractSessionToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token.length >= 32) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.length >= 32) return cookieToken;
  return null;
}

export function setSessionCookie(res: Response, token: string, rememberMe: boolean): void {
  const maxAge = Math.floor((rememberMe ? SESSION_TTL_MS * 4 : SESSION_TTL_MS) / 1000);
  const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAge}`;
  res.append('Set-Cookie', cookie);
}

export function clearSessionCookie(res: Response): void {
  const cookie = `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
  res.append('Set-Cookie', cookie);
}

export function setOAuthStateCookie(res: Response, state: string): void {
  const cookie = `${OAUTH_STATE_COOKIE_NAME}=${encodeURIComponent(state)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=600`;
  res.append('Set-Cookie', cookie);
}

export function clearOAuthStateCookie(res: Response): void {
  const cookie = `${OAUTH_STATE_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
  res.append('Set-Cookie', cookie);
}

// CSRF guard for mutating requests using cookie auth
export function verifyMutationOrigin(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    next();
    return;
  }
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'KamalWeb') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'Cross-origin request rejected' });
}

// In-memory sliding window rate limiter
const rateBuckets = new Map<string, number[]>();

export function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() || req.ip || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}

// Safe image validation using magic bytes
const ALLOWED_MIME_EXTENSIONS = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

function detectImageType(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function saveSafeUploadedImage(
  uploadsDir: string,
  dataUrl: string,
  maxBytes = 3 * 1024 * 1024
): { filename: string } | { error: string } {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { error: 'Only JPEG, PNG, or WEBP reference images are allowed.' };
  }
  const declaredMime = match[1];
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length === 0 || buffer.length > maxBytes) {
    return { error: 'Image must be smaller than 3 MB.' };
  }
  const actualMime = detectImageType(buffer);
  if (!actualMime || actualMime !== declaredMime) {
    return { error: 'Uploaded file content does not match a valid image format.' };
  }
  const ext = ALLOWED_MIME_EXTENSIONS.get(actualMime);
  if (!ext) {
    return { error: 'Unsupported image format.' };
  }
  fs.mkdirSync(uploadsDir, { recursive: true });
  const filename = `ref-${crypto.randomUUID()}${ext}`;
  const resolved = path.resolve(uploadsDir, filename);
  if (!resolved.startsWith(path.resolve(uploadsDir) + path.sep)) {
    return { error: 'Invalid upload destination.' };
  }
  fs.writeFileSync(resolved, buffer);
  return { filename };
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return !url.startsWith('//');
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function generateBookingReference(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `KHC-${yy}${mm}-${suffix}`;
}
