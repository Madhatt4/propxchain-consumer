import { User } from '@supabase/supabase-js';
import { Ed25519KeyIdentity } from '@propxchain/core-client';
import { logger } from '@/utils/logger';
import { supabase } from '../lib/supabase';
import { KeyPairService } from './keyPair.service';
import { MaterialRateLimitedError } from './keyMaterial.service';
import type { RestoreFailureReason } from './supabase.auth.service';

export type IdentityOutcome =
  | { identity: Ed25519KeyIdentity; failureReason?: undefined }
  | { identity: null; failureReason: RestoreFailureReason };

export type MigrateEnvelope = (identity: Ed25519KeyIdentity, encryptedKey: string) => Promise<void>;

const MAX_KEY_ATTEMPTS = 2;
const TRANSIENT_FAILURES: ReadonlySet<RestoreFailureReason> = new Set(['no_key', 'lookup_failed']);

const identityInFlight = new Map<string, Promise<IdentityOutcome>>();

async function saveNewKey(encryptedKey: string, principalText: string): Promise<string> {
  const { data, error } = await supabase.auth.updateUser({
    data: { encrypted_icp_key: encryptedKey, icp_principal: principalText },
  });
  if (error) {
    throw new Error(`Could not save the new ICP key: ${error.message}`);
  }
  const persistedKey = data?.user?.user_metadata?.encrypted_icp_key as string | undefined;
  if (!persistedKey) {
    throw new Error('Could not confirm the new ICP key was saved');
  }
  return persistedKey;
}

async function readServerKey(userId: string): Promise<string | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user || data.user.id !== userId) {
    throw new Error('Could not confirm whether this account already has an ICP key');
  }
  return (data.user.user_metadata?.encrypted_icp_key as string | undefined) ?? null;
}

async function restoreStoredKey(
  encryptedKey: string,
  userId: string,
  migrate: MigrateEnvelope,
): Promise<IdentityOutcome> {
  try {
    const identity = await KeyPairService.decryptAndRestore(encryptedKey, userId);
    await migrate(identity, encryptedKey);
    return { identity };
  } catch (keyRestoreError) {
    logger.error('ICP key restore failed during post-auth setup:', keyRestoreError);
    if (keyRestoreError instanceof MaterialRateLimitedError) return { identity: null, failureReason: 'rate_limited' };
    return { identity: null, failureReason: 'restore_failed' };
  }
}

async function createKey(userId: string, migrate: MigrateEnvelope): Promise<IdentityOutcome> {
  try {
    const { identity, encryptedKey } = await KeyPairService.generateAndEncrypt(userId);
    const persistedKey = await saveNewKey(encryptedKey, identity.getPrincipal().toText());
    if (persistedKey === encryptedKey) return { identity };
    return restoreStoredKey(persistedKey, userId, migrate);
  } catch (keyGenError) {
    logger.error('ICP key generation failed during post-auth setup:', keyGenError);
    if (keyGenError instanceof MaterialRateLimitedError) return { identity: null, failureReason: 'rate_limited' };
    return { identity: null, failureReason: 'no_key' };
  }
}

async function lookupThenCreate(userId: string, migrate: MigrateEnvelope): Promise<IdentityOutcome> {
  let serverKey: string | null;
  try {
    serverKey = await readServerKey(userId);
  } catch (lookupError) {
    logger.error('ICP key lookup failed during post-auth setup:', lookupError);
    return { identity: null, failureReason: 'lookup_failed' };
  }
  if (serverKey) return restoreStoredKey(serverKey, userId, migrate);
  return createKey(userId, migrate);
}

async function resolveIdentity(user: User, migrate: MigrateEnvelope): Promise<IdentityOutcome> {
  const snapshotKey = user.user_metadata?.encrypted_icp_key as string | undefined;
  if (snapshotKey) return restoreStoredKey(snapshotKey, user.id, migrate);

  let outcome = await lookupThenCreate(user.id, migrate);
  for (let attempt = 1; attempt < MAX_KEY_ATTEMPTS; attempt += 1) {
    if (outcome.identity || !TRANSIENT_FAILURES.has(outcome.failureReason)) break;
    outcome = await lookupThenCreate(user.id, migrate);
  }
  return outcome;
}

export function establishIdentity(user: User, migrate: MigrateEnvelope): Promise<IdentityOutcome> {
  const pending = identityInFlight.get(user.id);
  if (pending) return pending;
  const run = resolveIdentity(user, migrate).finally(() => identityInFlight.delete(user.id));
  identityInFlight.set(user.id, run);
  return run;
}

export function pendingIdentity(userId: string): Promise<IdentityOutcome> | undefined {
  return identityInFlight.get(userId);
}
