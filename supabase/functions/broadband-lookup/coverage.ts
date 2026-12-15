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
const SHORTEST_PLACE_NAME = 3;

export function cleanPostcode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const postcode = raw.replace(/\s+/g, '').toUpperCase();
  return UK_POSTCODE_RE.test(postcode) ? postcode : null;
}

function normaliseAddress(text: string): string {
  return text.toLowerCase().replace(/(\d)\s*-\s*(?=\d)/g, '$1to').replace(/[^a-z0-9]+/g, ' ').trim();
}

function withoutPostcode(address: string, postcode: string): string {
  const spaced = postcode.slice(0, -3) + '\\s*' + postcode.slice(-3);
  return address.replace(new RegExp(`\\b${spaced}\\b`, 'gi'), ' ');
}

function isPlace(text: string, places: string[]): boolean {
  const name = normaliseAddress(text);
  if (name === '') return true;
  return name.length >= SHORTEST_PLACE_NAME && places.some((place) => ` ${normaliseAddress(place)} `.includes(` ${name} `));
}

function homesNamedBy(address: string, places: string[]): string[] {
  const parts = address.split(',');
  const isOnlyPlacesAfter = (i: number): boolean => parts.slice(i + 1).every((part) => isPlace(part, places));
  return parts
    .map((_, i) => (isOnlyPlacesAfter(i) ? normaliseAddress(parts.slice(0, i + 1).join(' ')) : ''))
    .filter(Boolean);
}

export function findPremises(
  premises: OfcomPremises[],
  home: { address: string | null; postcode: string; places: string[] },
): OfcomPremises | null {
  if (!home.address) return null;
  const wanted = homesNamedBy(withoutPostcode(home.address, home.postcode), home.places);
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
