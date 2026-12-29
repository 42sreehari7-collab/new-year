import { LocalEncryptedDB } from './local';
import { SupabaseSecretFriendDB } from './supabase';
import { AppError } from '../errors';
import { isServerlessReadOnly } from '../setup-check';
import type { SecretFriendDB } from './types';

let dbInstance: SecretFriendDB | null = null;

export function getDB(): SecretFriendDB {
  if (dbInstance) return dbInstance;

  const requestedDriver = (process.env.DATABASE_DRIVER || 'auto').toLowerCase();
  const hasUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const hasSupabaseCreds = hasUrl && hasServiceKey;

  if (requestedDriver === 'supabase') {
    if (!hasSupabaseCreds) {
      const missing = [
        !hasUrl ? 'NEXT_PUBLIC_SUPABASE_URL' : null,
        !hasServiceKey ? 'SUPABASE_SERVICE_ROLE_KEY' : null,
      ]
        .filter(Boolean)
        .join(' and ');
      throw new AppError(
        `Missing required Supabase environment variable(s) on Vercel: ${missing}. Add them in Project Settings → Environment Variables and redeploy.`,
        503,
        'SUPABASE_NOT_CONFIGURED'
      );
    }
    dbInstance = new SupabaseSecretFriendDB();
    return dbInstance;
  }

  if (requestedDriver === 'local') {
    if (isServerlessReadOnly()) {
      throw new AppError(
        'DATABASE_DRIVER="local" cannot persist data on Vercel (read-only serverless filesystem). Set DATABASE_DRIVER="supabase" and connect a Supabase PostgreSQL database.',
        503,
        'SUPABASE_NOT_CONFIGURED'
      );
    }
    dbInstance = new LocalEncryptedDB();
    return dbInstance;
  }

  // auto mode
  if (hasSupabaseCreds) {
    dbInstance = new SupabaseSecretFriendDB();
    return dbInstance;
  }

  // Never fall back to read-only local filesystem on Vercel
  if (isServerlessReadOnly()) {
    const missing = [
      !hasUrl ? 'NEXT_PUBLIC_SUPABASE_URL' : null,
      !hasServiceKey ? 'SUPABASE_SERVICE_ROLE_KEY' : null,
    ]
      .filter(Boolean)
      .join(' and ');
    throw new AppError(
      `Vercel requires a persistent cloud database. Missing: ${missing}. Create a Supabase project, run supabase/schema.sql, add the environment variables in Vercel, and redeploy.`,
      503,
      'SUPABASE_NOT_CONFIGURED'
    );
  }

  dbInstance = new LocalEncryptedDB();
  return dbInstance;
}
