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
const SUB_HOME_WORDS = new Set([
  'flat', 'apartment', 'apt', 'unit', 'suite', 'floor', 'maisonette', 'studio', 'room', 'annexe', 'annex',
  'basement', 'penthouse',
]);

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

function withoutPostcode(address: string, postcode: string): string {
  const spaced = postcode.slice(0, -3) + '\\s*' + postcode.slice(-3);
  return address.replace(new RegExp(`\\b${spaced}\\b`, 'gi'), ' ');
}

function homeMarkers(address: string): string[] {
  const words = normaliseAddress(address).split(' ');
  return [...new Set(words.filter((word) => /\d/.test(word) || SUB_HOME_WORDS.has(word)))].sort();
}

function hasSameMarkers(a: string, b: string): boolean {
  return homeMarkers(a).join(' ') === homeMarkers(b).join(' ');
}

function containsPhrase(address: string, phrase: string): boolean {
  const wanted = normaliseAddress(phrase);
  return wanted !== '' && ` ${normaliseAddress(address)} `.includes(` ${wanted} `);
}

function addressAgrees(premises: OfcomPremises, address: string): boolean {
  const ofcom = premises.AddressShortDescription ?? '';
  const parts = ofcom.split(',');
  if (!hasSameMarkers(ofcom, address) || !containsPhrase(address, parts[parts.length - 1])) return false;
  return homeMarkers(ofcom).length > 0 || containsPhrase(address, parts[0]);
}

function leadingAddressParts(address: string): string[] {
  const parts = address.split(',');
  return parts.map((_, i) => normaliseAddress(parts.slice(0, i + 1).join(' '))).filter(Boolean);
}

function findByAddress(premises: OfcomPremises[], address: string): OfcomPremises | null {
  const wanted = leadingAddressParts(address);
  const textOf = (p: OfcomPremises): string => normaliseAddress(p.AddressShortDescription ?? '');
  const matches = premises.filter((p) => wanted.includes(textOf(p)) && addressAgrees(p, address));
  if (matches.length !== 1) return null;
  const isSplitIntoHomes = premises.some((p) => textOf(p).endsWith(` ${textOf(matches[0])}`));
  return isSplitIntoHomes ? null : matches[0];
}

export function findPremises(
  premises: OfcomPremises[],
  home: { postcode: string; uprn: string | null; address: string | null },
): OfcomPremises | null {
  if (!home.address) return null;
  const address = withoutPostcode(home.address, home.postcode);
  const byUprn = home.uprn ? premises.find((p) => cleanUprn(p.UPRN) === home.uprn) : undefined;
  return byUprn && addressAgrees(byUprn, address) ? byUprn : findByAddress(premises, address);
}

function positive(speed: number | null | undefined): number | null {
  return typeof speed === 'number' && Number.isFinite(speed) && speed > 0 ? speed : null;
}

export function coverageOf(premises: OfcomPremises | null): BroadbandCoverage | null {
  const maxDownMbps = positive(premises?.MaxPredictedDown);
  if (maxDownMbps === null) return null;
  return { maxDownMbps, maxUpMbps: positive(premises?.MaxPredictedUp) };
}
