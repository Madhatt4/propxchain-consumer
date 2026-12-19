import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { corsHeaders, preflight } from '../_shared/cors.ts';
import { checkRateLimit, getClientIp } from '../_shared/rate-limit.ts';
import { cleanPostcode, coverageOf, findPremises, type OfcomPremises } from './coverage.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const OFCOM_BROADBAND_KEY = (Deno.env.get('OFCOM_BROADBAND_KEY') ?? '').trim();

const OFCOM_COVERAGE_URL = 'https://api-proxy.ofcom.org.uk/broadband/coverage';
const POSTCODES_URL = 'https://api.postcodes.io/postcodes';
const PLACE_FIELDS = ['parish', 'admin_ward', 'admin_district', 'admin_county', 'region', 'country', 'bua'];
const UPSTREAM_TIMEOUT_MS = 7000;
const MAX_ADDRESS_LENGTH = 300;
const RATE_LIMIT_WINDOW_SECONDS = 60 * 60;
const RATE_LIMIT_MAX_PER_USER = 60;
const RATE_LIMIT_MAX_PER_VISITOR = 20;
const NO_SESSION = { persistSession: false, autoRefreshToken: false };

async function signedInUserId(req: Request): Promise<string | null> {
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return null;
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: NO_SESSION,
  });
  const { data, error } = await client.auth.getUser();
  return error ? null : data.user?.id ?? null;
}

async function premisesOnPostcode(postcode: string): Promise<OfcomPremises[]> {
  const res = await fetch(`${OFCOM_COVERAGE_URL}/${postcode}`, {
    headers: { 'Ocp-Apim-Subscription-Key': OFCOM_BROADBAND_KEY, Accept: 'application/json' },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`Ofcom answered ${res.status}`);
  const body = (await res.json()) as { Availability?: unknown };
  const listed: unknown[] = Array.isArray(body.Availability) ? body.Availability : [];
  return listed.filter((p): p is OfcomPremises => typeof p === 'object' && p !== null);
}

async function placesAround(postcode: string): Promise<string[]> {
  const res = await fetch(`${POSTCODES_URL}/${postcode}`, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`postcodes.io answered ${res.status}`);
  const { result } = (await res.json()) as { result?: Record<string, unknown> };
  return PLACE_FIELDS.map((field) => result?.[field]).filter((name): name is string => typeof name === 'string');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  const reply = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), ...extra } });

  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY || !OFCOM_BROADBAND_KEY) {
    console.error('[broadband-lookup] a required environment variable is missing');
    return reply({ error: 'Server misconfiguration' }, 500);
  }

  const userId = await signedInUserId(req);
  const limit = await checkRateLimit({
    key: userId ? `broadband-lookup:user:${userId}` : `broadband-lookup:ip:${getClientIp(req)}`,
    limit: userId ? RATE_LIMIT_MAX_PER_USER : RATE_LIMIT_MAX_PER_VISITOR,
    windowSeconds: RATE_LIMIT_WINDOW_SECONDS,
    supabaseAdmin: createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: NO_SESSION }),
  });
  if (!limit.allowed) {
    return reply({ error: 'rate_limited' }, 429, { 'Retry-After': String(limit.retryAfter) });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const postcode = cleanPostcode(body?.postcode);
  if (!postcode) return reply({ error: 'Missing or invalid postcode' }, 400);
  const address = typeof body?.address === 'string' ? body.address.slice(0, MAX_ADDRESS_LENGTH) : null;

  try {
    const [premises, places] = await Promise.all([premisesOnPostcode(postcode), placesAround(postcode)]);
    return reply(coverageOf(findPremises(premises, { address, postcode, places })));
  } catch (err) {
    console.error('[broadband-lookup] lookup failed:', err instanceof Error ? err.message : 'unknown');
    return reply({ error: 'Broadband data is unavailable' }, 502);
  }
});
