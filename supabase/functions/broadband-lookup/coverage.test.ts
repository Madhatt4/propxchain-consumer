import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { cleanPostcode, cleanUprn, coverageOf, findPremises } from './coverage.ts';

const depot = { UPRN: 100081253392, AddressShortDescription: 'SANDY DELIVERY OFFICE, 2, PARK ROAD', MaxPredictedDown: 1800, MaxPredictedUp: 220 };
const one = { UPRN: 11, AddressShortDescription: '1, HIGH STREET', MaxPredictedDown: 80, MaxPredictedUp: 20 };
const eleven = { UPRN: 12, AddressShortDescription: '11, HIGH STREET', MaxPredictedDown: 24, MaxPredictedUp: 1 };

Deno.test('cleanPostcode should strip spaces and reject anything that is not a postcode', () => {
  assertEquals(cleanPostcode(' sg19 1aa '), 'SG191AA');
  assertEquals(cleanPostcode('SG19 1AA/../keys'), null);
  assertEquals(cleanPostcode(''), null);
  assertEquals(cleanPostcode(undefined), null);
});

Deno.test('cleanUprn should ignore leading zeros and reject non-digits', () => {
  assertEquals(cleanUprn('000000000011'), '11');
  assertEquals(cleanUprn(100081253392), '100081253392');
  assertEquals(cleanUprn('abc'), null);
  assertEquals(cleanUprn(null), null);
});

const flat2 = { UPRN: 21, AddressShortDescription: 'FLAT 2, 10, HIGH STREET', MaxPredictedDown: 50, MaxPredictedUp: 9 };
const flatA = { UPRN: 22, AddressShortDescription: 'FLAT A, 10, HIGH STREET', MaxPredictedDown: 50, MaxPredictedUp: 9 };
const ten = { UPRN: 20, AddressShortDescription: '10, HIGH STREET', MaxPredictedDown: 1000, MaxPredictedUp: 100 };
const house = { UPRN: 30, AddressShortDescription: 'FAIRFIELD HOUSE, FAIRFIELD ROAD', MaxPredictedDown: 80, MaxPredictedUp: 20 };

function find(list: typeof one[], address: string | null, uprn: string | null = null) {
  return findPremises(list, { postcode: 'SG191AA', uprn, address });
}

Deno.test('findPremises should match on the UPRN when the address agrees', () => {
  const longName = { ...one, AddressShortDescription: 'RIVER BANK, 1, HIGH STREET' };
  assertEquals(find([eleven, longName], '1 High Street, Sandy, SG19 1AA', '11'), longName);
  assertEquals(find([house], 'Fairfield House, Fairfield Road, Sandy', '30'), house);
});

Deno.test('findPremises should ignore a UPRN that belongs to another home', () => {
  assertEquals(find([one, eleven], '11 High Street, Sandy, SG19 1AA', '11'), eleven);
  assertEquals(find([one], '3 High Street, Sandy, SG19 1AA', '11'), null);
  assertEquals(find([one], '1 Park Road, Sandy, SG19 1AA', '11'), null);
  assertEquals(find([house], 'Fairfield Cottage, Fairfield Road, Sandy', '30'), null);
});

Deno.test('findPremises should match the whole address, with or without town and postcode', () => {
  assertEquals(find([eleven, one], '1 High Street'), one);
  assertEquals(find([eleven, one], '1 High Street, Sandy, sg191aa'), one);
  assertEquals(find([eleven, one], '1, High Street, Sandy, SG19 1AA', '999'), one);
});

Deno.test('findPremises should match a flat to its own line', () => {
  assertEquals(find([ten, flat2], 'Flat 2, 10 High Street, Sandy, SG19 1AA'), flat2);
});

Deno.test('findPremises should never give a flat the speed of the main building', () => {
  assertEquals(find([ten, flat2], '10 High Street, Flat 2, Sandy'), null);
  assertEquals(find([ten], 'Flat 2, 10 High Street, Sandy'), null);
  assertEquals(find([ten], '10 High Street, Flat A, Sandy'), null);
  assertEquals(find([ten], 'Flat A, 10 High Street, Sandy', '20'), null);
});

Deno.test('findPremises should say nothing for a building that is split into homes', () => {
  assertEquals(find([ten, flatA], '10 High Street, Sandy'), null);
});

Deno.test('findPremises should say nothing rather than guess a neighbour', () => {
  assertEquals(find([one, eleven], '3 High Street'), null);
  assertEquals(find([one, eleven], null, '11'), null);
  assertEquals(find([one, { ...one, UPRN: 13 }], '1 High Street'), null);
  assertEquals(find([house], 'Fairfield House Cottage, Fairfield Road'), null);
  assertEquals(find([{ ...one, AddressShortDescription: '' }], ', ,', '11'), null);
});

Deno.test('coverageOf should give both speeds', () => {
  assertEquals(coverageOf(one), { maxDownMbps: 80, maxUpMbps: 20 });
});

Deno.test('coverageOf should say nothing without a usable download speed', () => {
  assertEquals(coverageOf(null), null);
  assertEquals(coverageOf({ ...one, MaxPredictedDown: 0 }), null);
  assertEquals(coverageOf({ ...one, MaxPredictedDown: -1 }), null);
  assertEquals(coverageOf({ ...one, MaxPredictedUp: -1 }), { maxDownMbps: 80, maxUpMbps: null });
});
