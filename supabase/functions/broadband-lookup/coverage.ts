export interface OfcomPremises {
  UPRN?: number | string | null;
  AddressShortDescription?: string | null;
  MaxPredictedDown?: number | null;
  MaxPredictedUp?: number | null;
}

export interface BroadbandCoverage {
  maxDownMbps: number;
  maxUpMbps: number | null;
}

const UK_POSTCODE_RE = /^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$/;
const UPRN_RE = /^\d{1,12}$/;

export function cleanPostcode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const postcode = raw.replace(/\s+/g, '').toUpperCase();
  return UK_POSTCODE_RE.test(postcode) ? postcode : null;
}

export function cleanUprn(raw: unknown): string | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const digits = String(raw).trim().replace(/^0+/, '');
  return UPRN_RE.test(digits) ? digits : null;
}

function normaliseAddress(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function leadingAddressParts(addressLine: string): string[] {
  const parts = addressLine.split(',');
  return parts.map((_, i) => normaliseAddress(parts.slice(0, i + 1).join(' '))).filter(Boolean);
}

export function findPremises(
  premises: OfcomPremises[],
  uprn: string | null,
  addressLine: string | null,
): OfcomPremises | null {
  const byUprn = uprn ? premises.find((p) => cleanUprn(p.UPRN) === uprn) : undefined;
  if (byUprn) return byUprn;
  if (!addressLine) return null;
  const wanted = leadingAddressParts(addressLine);
  const matches = premises.filter((p) => wanted.includes(normaliseAddress(p.AddressShortDescription ?? '')));
  return matches.length === 1 ? matches[0] : null;
}

function positive(speed: number | null | undefined): number | null {
  return typeof speed === 'number' && Number.isFinite(speed) && speed > 0 ? speed : null;
}

export function coverageOf(premises: OfcomPremises | null): BroadbandCoverage | null {
  const maxDownMbps = positive(premises?.MaxPredictedDown);
  if (maxDownMbps === null) return null;
  return { maxDownMbps, maxUpMbps: positive(premises?.MaxPredictedUp) };
}
