export interface OfcomPremises {
  AddressShortDescription?: string | null;
  MaxPredictedDown?: number | null;
  MaxPredictedUp?: number | null;
}

export interface BroadbandCoverage {
  maxDownMbps: number;
  maxUpMbps: number | null;
}

const UK_POSTCODE_RE = /^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$/;
const HOME_WORDS = new Set([
  'flat', 'apartment', 'apt', 'unit', 'suite', 'floor', 'maisonette', 'studio', 'room', 'bedsit', 'annexe', 'annex',
  'basement', 'penthouse', 'house', 'cottage', 'lodge', 'barn', 'bungalow', 'building', 'block', 'court', 'tower',
  'stables', 'farm', 'farmhouse', 'villa', 'hall', 'plot', 'rear', 'upper', 'lower',
]);

export function cleanPostcode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const postcode = raw.replace(/\s+/g, '').toUpperCase();
  return UK_POSTCODE_RE.test(postcode) ? postcode : null;
}

function normaliseAddress(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function withoutPostcode(address: string, postcode: string): string {
  const spaced = postcode.slice(0, -3) + '\\s*' + postcode.slice(-3);
  return address.replace(new RegExp(`\\b${spaced}\\b`, 'gi'), ' ');
}

function couldNameAHome(text: string): boolean {
  return normaliseAddress(text).split(' ').some((word) => /\d/.test(word) || HOME_WORDS.has(word));
}

function homesNamedBy(address: string): string[] {
  const parts = address.split(',');
  const isOnlyPlaceAfter = (i: number): boolean => !parts.slice(i + 1).some(couldNameAHome);
  return parts
    .map((_, i) => (isOnlyPlaceAfter(i) ? normaliseAddress(parts.slice(0, i + 1).join(' ')) : ''))
    .filter(Boolean);
}

export function findPremises(premises: OfcomPremises[], address: string | null, postcode: string): OfcomPremises | null {
  if (!address) return null;
  const wanted = homesNamedBy(withoutPostcode(address, postcode));
  const textOf = (p: OfcomPremises): string => normaliseAddress(String(p.AddressShortDescription ?? ''));
  const matches = premises.filter((p) => wanted.includes(textOf(p)));
  if (matches.length !== 1) return null;
  const isSplitIntoHomes = premises.some((p) => textOf(p).endsWith(` ${textOf(matches[0])}`));
  return isSplitIntoHomes ? null : matches[0];
}

function positive(speed: number | null | undefined): number | null {
  return typeof speed === 'number' && Number.isFinite(speed) && speed > 0 ? speed : null;
}

export function coverageOf(premises: OfcomPremises | null): BroadbandCoverage | null {
  const maxDownMbps = positive(premises?.MaxPredictedDown);
  if (maxDownMbps === null) return null;
  return { maxDownMbps, maxUpMbps: positive(premises?.MaxPredictedUp) };
}
