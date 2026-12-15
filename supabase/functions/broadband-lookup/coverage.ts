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
const STREET_WORDS = new Map<string, string>(Object.entries({
  st: 'street', rd: 'road', ave: 'avenue', av: 'avenue', ln: 'lane', cl: 'close', dr: 'drive', ct: 'court',
  cres: 'crescent', cresc: 'crescent', gdns: 'gardens', pl: 'place', sq: 'square', ter: 'terrace', terr: 'terrace',
  gr: 'grove', gro: 'grove', pk: 'park', hl: 'hill', mws: 'mews', wy: 'way',
}));

export function cleanPostcode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const postcode = raw.replace(/\s+/g, '').toUpperCase();
  return UK_POSTCODE_RE.test(postcode) ? postcode : null;
}

function normaliseAddress(text: string): string {
  return text
    .toLowerCase()
    .replace(/(\d)\s*-\s*(?=\d)/g, '$1to')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((word) => STREET_WORDS.get(word) ?? word)
    .join(' ');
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

function withoutTrailingPlaces(home: string, places: string[]): string[] {
  const names = places.map(normaliseAddress).filter((name) => name.length >= SHORTEST_PLACE_NAME);
  const found = [home];
  let rest = home;
  for (let name = names.find((n) => rest.endsWith(` ${n}`)); name; name = names.find((n) => rest.endsWith(` ${n}`))) {
    rest = rest.slice(0, -(name.length + 1));
    found.push(rest);
  }
  return found;
}

function homesNamedBy(address: string, places: string[]): string[] {
  const parts = address.split(',');
  const isOnlyPlacesAfter = (i: number): boolean => parts.slice(i + 1).every((part) => isPlace(part, places));
  return parts
    .map((_, i) => (isOnlyPlacesAfter(i) ? normaliseAddress(parts.slice(0, i + 1).join(' ')) : ''))
    .filter(Boolean)
    .flatMap((home) => withoutTrailingPlaces(home, places));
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
