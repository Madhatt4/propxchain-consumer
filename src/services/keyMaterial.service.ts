import { supabase } from '../lib/supabase';

const MATERIAL_BYTES = 32;
const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/derive-key-material`;

export class MaterialUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MaterialUnavailableError';
  }
}

/** Rate limited. NEVER treat as a decrypt failure — it is retry-later. */
export class MaterialRateLimitedError extends MaterialUnavailableError {
  constructor() {
    super('key material rate limited — retry later');
    this.name = 'MaterialRateLimitedError';
  }
}

interface CachedMaterial {
  material: Uint8Array;
  pepperVersion: number;
}

const cache = new Map<string, CachedMaterial>();
const SESSION_PREFIX = 'pxc:key-material:';

function decodeBase64(input: string): Uint8Array {
  const binary = atob(input);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function sessionStore(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function readSession(cacheKey: string): CachedMaterial | null {
  const raw = sessionStore()?.getItem(SESSION_PREFIX + cacheKey);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { material?: string; pepperVersion?: number };
    if (!parsed.material || typeof parsed.pepperVersion !== 'number') return null;
    const material = decodeBase64(parsed.material);
    return material.length === MATERIAL_BYTES ? { material, pepperVersion: parsed.pepperVersion } : null;
  } catch {
    return null;
  }
}

function remember(cacheKey: string, value: CachedMaterial): void {
  cache.set(cacheKey, value);
  try {
    sessionStore()?.setItem(
      SESSION_PREFIX + cacheKey,
      JSON.stringify({ material: encodeBase64(value.material), pepperVersion: value.pepperVersion }),
    );
  } catch {
    return;
  }
}

export function forgetKeyMaterial(): void {
  cache.clear();
  const store = sessionStore();
  if (!store) return;
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(SESSION_PREFIX)) keys.push(key);
  }
  keys.forEach((key) => store.removeItem(key));
}

export const keyMaterialService = {
  /**
   * Fetch this user's HKDF material from the derive-key-material oracle.
   *
   * @param pepperVersion the version stamped on the blob being decrypted. Omit
   *   for a fresh encrypt (the server picks the current version and echoes it).
   *   Passing the blob's own version is what makes rotation safe.
   */
  async getMaterial(pepperVersion?: number): Promise<CachedMaterial> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new MaterialUnavailableError('no session — cannot derive key material');

    const userId = session.user.id;
    const cacheKey = `${userId}:${pepperVersion ?? 'current'}`;
    const hit = cache.get(cacheKey) ?? readSession(cacheKey);
    if (hit) {
      cache.set(cacheKey, hit);
      return hit;
    }

    let response: Response;
    try {
      response = await fetch(FN_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(pepperVersion ? { pepperVersion } : {}),
      });
    } catch (networkError) {
      throw new MaterialUnavailableError(`key material oracle unreachable: ${networkError}`);
    }

    if (response.status === 429) throw new MaterialRateLimitedError();
    if (!response.ok) {
      throw new MaterialUnavailableError(`key material oracle returned ${response.status}`);
    }

    const body = (await response.json()) as { material?: string; pepperVersion?: number };
    if (!body.material || typeof body.pepperVersion !== 'number') {
      throw new MaterialUnavailableError('malformed key material response');
    }
    // Defence-in-depth: a specific version was requested (decrypting an
    // existing blob), so the oracle echoing a different one is a server bug,
    // not something to silently cache and decrypt against.
    if (pepperVersion && pepperVersion !== body.pepperVersion) {
      throw new MaterialUnavailableError(
        `oracle echoed pepper version ${body.pepperVersion}, expected ${pepperVersion}`,
      );
    }

    const material = decodeBase64(body.material);
    if (material.length !== MATERIAL_BYTES) {
      throw new MaterialUnavailableError(
        `key material is ${material.length} bytes, expected ${MATERIAL_BYTES}`,
      );
    }

    const result = { material, pepperVersion: body.pepperVersion };
    remember(cacheKey, result);
    remember(`${userId}:${body.pepperVersion}`, result);
    return result;
  },
};
