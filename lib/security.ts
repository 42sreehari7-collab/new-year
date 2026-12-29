import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { cookies } from 'next/headers';
import { AppError } from './errors';
import { isServerlessReadOnly } from './setup-check';
import { normalizeAccessCodeInput } from './utils';

const DATA_DIR = path.join(process.cwd(), 'data');
const KEY_FILE = path.join(DATA_DIR, '.instance-keys.json');

interface InstanceKeys {
  sessionSecret: string;
  encryptionKey: string;
  defaultAdminPasswordHash?: string;
}

let cachedKeys: InstanceKeys | null = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function getInstanceKeys(): InstanceKeys {
  if (cachedKeys) return cachedKeys;

  const envSession = process.env.SESSION_SECRET?.trim();
  const envEnc = process.env.DATA_ENCRYPTION_KEY?.trim();

  if (envSession && envSession.length >= 16 && envEnc && envEnc.length >= 16) {
    cachedKeys = { sessionSecret: envSession, encryptionKey: envEnc };
    return cachedKeys;
  }

  // Never attempt to write local key files on Vercel's read-only serverless filesystem
  if (isServerlessReadOnly()) {
    if (envSession && envSession.length >= 16) {
      cachedKeys = { sessionSecret: envSession, encryptionKey: envEnc || envSession };
      return cachedKeys;
    }
    throw new AppError(
      'Missing SESSION_SECRET environment variable on Vercel. Add a random 32+ character SESSION_SECRET in Vercel Project Settings → Environment Variables and redeploy.',
      503,
      'MISSING_ENV'
    );
  }

  ensureDataDir();
  if (fs.existsSync(KEY_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8')) as Partial<InstanceKeys>;
      if (parsed.sessionSecret && parsed.encryptionKey) {
        cachedKeys = {
          sessionSecret: envSession && envSession.length >= 16 ? envSession : parsed.sessionSecret,
          encryptionKey: envEnc && envEnc.length >= 16 ? envEnc : parsed.encryptionKey,
          defaultAdminPasswordHash: parsed.defaultAdminPasswordHash,
        };
        return cachedKeys;
      }
    } catch {
      // Fall through and regenerate if corrupted and empty
    }
  }

  const generated: InstanceKeys = {
    sessionSecret: envSession && envSession.length >= 16 ? envSession : crypto.randomBytes(32).toString('hex'),
    encryptionKey: envEnc && envEnc.length >= 16 ? envEnc : crypto.randomBytes(32).toString('hex'),
  };
  const tmpFile = `${KEY_FILE}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(generated, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, KEY_FILE);
  cachedKeys = generated;
  return cachedKeys;
}

export function getSessionSecret(): string {
  const envSession = process.env.SESSION_SECRET?.trim();
  if (envSession && envSession.length >= 16) {
    return envSession;
  }
  return getInstanceKeys().sessionSecret;
}

export function getEncryptionKeyBuffer(): Buffer {
  return crypto
    .createHash('sha256')
    .update(getInstanceKeys().encryptionKey)
    .digest();
}

export function getAdminConfiguredPassword(): string | null {
  const pw = process.env.ADMIN_PASSWORD?.trim();
  if (pw && pw.length > 0) return pw;
  return null;
}

/**
 * Verifies admin password against env ADMIN_PASSWORD using timing-safe comparison.
 * In production, ADMIN_PASSWORD MUST be explicitly configured via environment variable.
 */
export function verifyAdminPassword(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;

  const configured = getAdminConfiguredPassword();
  if (!configured) {
    return false;
  }

  const candidateHash = crypto.createHash('sha256').update(trimmed).digest();
  const configuredHash = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(candidateHash, configuredHash);
}

// ==============================================================================
// Unambiguous Student Access Code Generator & Salted scrypt Hashing
// ==============================================================================

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 chars (no 0/O/1/I)

/**
 * Generates a unique, human-friendly, high-entropy access code formatted as:
 *   SF27-XXXX-XXXX  (8 random chars from 32-symbol alphabet = 40 bits of entropy)
 */
export function generateStudentAccessCode(): string {
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    part2 += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `SF27-${part1}-${part2}`;
}

export function hashAccessCode(rawCode: string): { hash: string; salt: string } {
  const normalized = normalizeAccessCodeInput(rawCode);
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalized, salt, 32).toString('hex');
  return { hash: derived, salt };
}

export function verifyAccessCode(rawCode: string, storedHash: string, storedSalt: string): boolean {
  if (!rawCode || !storedHash || !storedSalt) return false;
  const normalized = normalizeAccessCodeInput(rawCode);
  if (normalized.length < 4) return false;

  try {
    const derived = crypto.scryptSync(normalized, storedSalt, 32);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// ==============================================================================
// AES-256-GCM Encryption at Rest (for local encrypted database)
// ==============================================================================

export function encryptString(plaintext: string): string {
  const key = getEncryptionKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return JSON.stringify({
    v: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: authTag.toString('base64'),
    data: ciphertext.toString('base64'),
  });
}

export function decryptString(envelope: string): string {
  const key = getEncryptionKeyBuffer();
  const parsed = JSON.parse(envelope) as {
    v: number;
    alg: string;
    iv: string;
    tag: string;
    data: string;
  };
  if (parsed.v !== 1 || parsed.alg !== 'aes-256-gcm') {
    throw new Error('Unsupported database encryption envelope.');
  }
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(parsed.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(parsed.data, 'base64')),
    decipher.final(),
  ]);
  return plaintext.toString('utf8');
}

// ==============================================================================
// Signed HttpOnly Session Cookies (Domain-separated student vs admin)
// ==============================================================================

export const STUDENT_COOKIE_NAME = 'sf27_student_session';
export const ADMIN_COOKIE_NAME = 'sf27_admin_session';

const STUDENT_SESSION_TTL_SEC = 60 * 60 * 24 * 14; // 14 days
const ADMIN_SESSION_TTL_SEC = 60 * 60 * 6; // 6 hours

export interface StudentSessionPayload {
  role: 'student';
  studentId: number;
  jti: string;
  iat: number;
  exp: number;
}

export interface AdminSessionPayload {
  role: 'admin';
  jti: string;
  iat: number;
  exp: number;
}

function signToken(namespace: 'student' | 'admin', payloadJson: string): string {
  const encoded = Buffer.from(payloadJson, 'utf8').toString('base64url');
  const mac = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${namespace}.${encoded}`)
    .digest('base64url');
  return `${encoded}.${mac}`;
}

function verifyToken<T>(namespace: 'student' | 'admin', token: string | undefined): T | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(`${namespace}.${encoded}`)
      .digest();
    const actualSig = Buffer.from(sig, 'base64url');
    if (expectedSig.length !== actualSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T & {
      role?: string;
      exp?: number;
    };

    if (payload.role !== namespace) return null;
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function isSecureCookieEnv(): boolean {
  return process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_COOKIES !== 'true';
}

export function buildStudentSessionCookie(studentId: number): {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: 'lax';
    path: string;
    maxAge: number;
  };
} {
  const now = Math.floor(Date.now() / 1000);
  const payload: StudentSessionPayload = {
    role: 'student',
    studentId,
    jti: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp: now + STUDENT_SESSION_TTL_SEC,
  };
  return {
    name: STUDENT_COOKIE_NAME,
    value: signToken('student', JSON.stringify(payload)),
    options: {
      httpOnly: true,
      secure: isSecureCookieEnv(),
      sameSite: 'lax',
      path: '/',
      maxAge: STUDENT_SESSION_TTL_SEC,
    },
  };
}

export function buildAdminSessionCookie(): {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: 'strict';
    path: string;
    maxAge: number;
  };
} {
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    role: 'admin',
    jti: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp: now + ADMIN_SESSION_TTL_SEC,
  };
  return {
    name: ADMIN_COOKIE_NAME,
    value: signToken('admin', JSON.stringify(payload)),
    options: {
      httpOnly: true,
      secure: isSecureCookieEnv(),
      sameSite: 'strict',
      path: '/',
      maxAge: ADMIN_SESSION_TTL_SEC,
    },
  };
}

export function readStudentSessionFromToken(token: string | undefined): StudentSessionPayload | null {
  return verifyToken<StudentSessionPayload>('student', token);
}

export function readAdminSessionFromToken(token: string | undefined): AdminSessionPayload | null {
  return verifyToken<AdminSessionPayload>('admin', token);
}

export function getStudentSession(): StudentSessionPayload | null {
  const token = cookies().get(STUDENT_COOKIE_NAME)?.value;
  if (!token) return null;
  return readStudentSessionFromToken(token);
}

export function getAdminSession(): AdminSessionPayload | null {
  const token = cookies().get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;
  return readAdminSessionFromToken(token);
}

// ==============================================================================
// In-Memory Sliding Window Rate Limiter (with progressive lockout)
// ==============================================================================

interface RateEntry {
  count: number;
  windowStart: number;
  blockedUntil: number;
}

const rateBuckets = new Map<string, RateEntry>();

export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry) return { allowed: true, retryAfterSec: 0 };

  if (entry.blockedUntil > now) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.blockedUntil - now) / 1000) };
  }
  if (now - entry.windowStart > windowMs) {
    rateBuckets.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxAttempts) {
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - entry.windowStart)) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordRateLimitFailure(
  key: string,
  maxAttempts: number,
  windowMs: number,
  lockoutMs: number
): void {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now - entry.windowStart > windowMs) {
    rateBuckets.set(key, { count: 1, windowStart: now, blockedUntil: 0 });
    return;
  }
  entry.count += 1;
  if (entry.count >= maxAttempts) {
    entry.blockedUntil = now + lockoutMs;
  }
}

export function clearRateLimit(key: string): void {
  rateBuckets.delete(key);
}

export function getClientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return headers.get('x-real-ip')?.trim() || 'local';
}
