import { LocalEncryptedDB } from './local';
import { SupabaseSecretFriendDB } from './supabase';
import type { SecretFriendDB } from './types';

let dbInstance: SecretFriendDB | null = null;

export function getDB(): SecretFriendDB {
  if (dbInstance) return dbInstance;

  const requestedDriver = (process.env.DATABASE_DRIVER || 'auto').toLowerCase();
  const hasSupabaseCreds = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );

  if (requestedDriver === 'supabase') {
    if (!hasSupabaseCreds) {
      throw new Error(
        'DATABASE_DRIVER is set to "supabase", but NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.'
      );
    }
    dbInstance = new SupabaseSecretFriendDB();
    return dbInstance;
  }

  if (requestedDriver === 'local') {
    dbInstance = new LocalEncryptedDB();
    return dbInstance;
  }

  // auto mode
  if (hasSupabaseCreds) {
    dbInstance = new SupabaseSecretFriendDB();
  } else {
    dbInstance = new LocalEncryptedDB();
  }
  return dbInstance;
}
