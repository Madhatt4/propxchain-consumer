// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2025 PropXchain Ltd

/**
 * Single source of truth for the security headers served in BOTH environments:
 * the Vite dev server (`vite.config.ts`) and production on the IC asset
 * canister (`public/.ic-assets.json5`).
 *
 * The two used to be hand-maintained copies and had already drifted — dev
 * carried two font hosts in connect-src that prod did not. A CSP that is
 * looser in dev than in prod is worse than useless: it lets a request pass
 * locally and fail only once it is live. The vitest guard in
 * `src/__tests__/config/security-headers.test.ts` fails the suite if
 * `.ic-assets.json5` stops matching this file.
 */

/**
 * SHA-256 of each executable inline <script> in index.html (security scan M4).
 * With these listed, browsers ignore 'unsafe-inline' for scripts, so injected
 * markup can no longer run script. The hashes are of the LF-checked-out source,
 * which is byte-for-byte what the built site serves;
 * src/__tests__/config/security-headers.test.ts fails if index.html changes
 * without updating them.
 */
export const INLINE_SCRIPT_HASHES = [
  "'sha256-aaMnQaivx2+wNujJaBsqWVdn1RhD0bELSXR4iTgIrOg='", // gtag dataLayer bootstrap
  "'sha256-JX+KKqObgr3QmNP++Rc3Ovajp3bvQ8/A6SEwp+Hjdcg='", // theme before React mounts
  "'sha256-gGt2r0fTuR5SCRnzwozO0D+RekZBjM33H8tcx8BPkO8='", // BrowserRouter auth redirects
  "'sha256-08FPA4mXi+p4WsPjojT/Zm+jSitvKMB/iOJ/Q13lH44='", // stale service-worker cleanup
]

/** @type {Record<string, string[]>} */
const CSP_DIRECTIVES = {
  'default-src': ["'self'"],
  // No 'unsafe-eval': with Google's tag host allowed, it would let anyone who
  // can edit the tag run arbitrary code on the origin that holds sign-in
  // tokens. The built bundle has no eval, no live new Function and no
  // WebAssembly (so no 'wasm-unsafe-eval' either). The only Function("return
  // this") calls are core-js global-object fallbacks behind globalThis, which
  // every supported browser has, so they never run.
  'script-src': [
    "'self'",
    ...INLINE_SCRIPT_HASHES,
    'https://www.googletagmanager.com',
    'https://apis.google.com/js/',
    'https://apis.google.com/_/scs/',
    'https://accounts.google.com/gsi/',
    'https://challenges.cloudflare.com',
  ],
  'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://accounts.google.com/gsi/style'],
  'img-src': [
    "'self'",
    'data:',
    'blob:',
    'https://*.google-analytics.com',
    'https://*.googletagmanager.com',
    'https:',
    'https://*.basemaps.cartocdn.com',
    // Map tiles (#400): CARTO serves the bare host, OSM is the no-key fallback.
    'https://basemaps.cartocdn.com',
    'https://tile.openstreetmap.org',
  ],
  'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
  'connect-src': [
    "'self'",
    'https://api.propxchain.com',
    'https://*.google-analytics.com',
    'https://analytics.google.com',
    'https://*.analytics.google.com',
    'https://*.googletagmanager.com',
    // Google Tag Assistant lists these two for measurement (Ads linking / signals).
    'https://stats.g.doubleclick.net',
    'https://www.google.com',
    'https://ic0.app',
    'https://*.ic0.app',
    'https://icp0.io',
    'https://*.icp0.io',
    'https://icp-api.io',
    'https://identity.ic0.app',
    'https://id.ai',
    // This app's own Supabase project only (auth, REST, storage, edge
    // functions share the host; wss for realtime). A wildcard would let a
    // script exfiltrate to any Supabase project.
    'https://bhacvhrbdmlkawpkhklq.supabase.co',
    'wss://bhacvhrbdmlkawpkhklq.supabase.co',
    // M4: exact hosts, not *.workers.dev / *.onrender.com (anyone can host
    // there, so those wildcards let injected script send data to its own
    // Worker). *.hatton-marc.workers.dev is only this Cloudflare account.
    'https://*.hatton-marc.workers.dev',
    'https://propxchain-proxy-render.onrender.com',
    'https://*.stripe.com',
    'https://landregistry.data.gov.uk',
    'https://api.postcodes.io',
    'https://environment.data.gov.uk',
    'https://www.planning.data.gov.uk',
    'https://www.planit.org.uk',
    // Property report ground checks: coal mining high risk areas (Mining
    // Remediation Authority) and the BGS radon atlas.
    'https://services-eu1.arcgis.com',
    'https://map.bgs.ac.uk',
    'https://www.googleapis.com',
    'https://accounts.google.com/gsi/',
  ],
  'frame-src': [
    "'self'",
    'https://identity.ic0.app',
    'https://id.ai',
    'https://*.stripe.com',
    'https://docs.google.com',
    'https://accounts.google.com',
    'https://challenges.cloudflare.com',
  ],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'", 'https://*.stripe.com'],
}

/** @param {Record<string, string[]>} directives */
const serialise = (directives) => `${Object.entries(directives)
  .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
  .join('; ')};`

export const CONTENT_SECURITY_POLICY = serialise(CSP_DIRECTIVES)

/**
 * The Vite dev server injects its own inline React-refresh preamble, which no
 * fixed hash can cover, so dev swaps the inline-script hashes for
 * 'unsafe-inline'. That swap is the ONLY difference; the test enforces it.
 */
export const DEV_CONTENT_SECURITY_POLICY = serialise({
  ...CSP_DIRECTIVES,
  'script-src': CSP_DIRECTIVES['script-src'].filter((s) => !INLINE_SCRIPT_HASHES.includes(s)).concat("'unsafe-inline'"),
})

export const APP_CHECK_CONTENT_SECURITY_POLICY = serialise({
  'default-src': ["'none'"],
  'script-src': ["'self'", 'https://challenges.cloudflare.com'],
  'style-src': ["'unsafe-inline'"],
  'connect-src': ["'self'", 'https://challenges.cloudflare.com'],
  'frame-src': ['https://challenges.cloudflare.com'],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
  'frame-ancestors': ['capacitor://localhost', 'https://localhost'],
})

export const SECURITY_HEADERS = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
}

export const DEV_SECURITY_HEADERS = {
  ...SECURITY_HEADERS,
  'Content-Security-Policy': DEV_CONTENT_SECURITY_POLICY,
}
