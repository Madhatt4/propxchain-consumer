import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { cleanPostcode, coverageOf, findPremises } from './coverage.ts';

const one = { AddressShortDescription: '1, HIGH STREET', MaxPredictedDown: 80, MaxPredictedUp: 20 };

Deno.test('cleanPostcode should strip spaces and reject anything that is not a postcode', () => {
  assertEquals(cleanPostcode(' sg19 1aa '), 'SG191AA');
  assertEquals(cleanPostcode('SG19 1AA/../keys'), null);
  assertEquals(cleanPostcode(''), null);
  assertEquals(cleanPostcode(undefined), null);
});

function named(AddressShortDescription: string): typeof one {
  return { AddressShortDescription, MaxPredictedDown: 80, MaxPredictedUp: 20 };
}

const PLACES = ['Sandy', 'Biggleswade West', 'Central Bedfordshire', 'East of England', 'England'];

function find(list: typeof one[], address: string | null): string | null {
  return findPremises(list, { address, postcode: 'SG191AA', places: PLACES })?.AddressShortDescription ?? null;
}

Deno.test('findPremises should match the whole address, with or without town and postcode', () => {
  for (const address of ['1 High Street', '1 High Street, Sandy, sg191aa', '1, High Street, Sandy, Bedfordshire, SG19 1AA']) {
    assertEquals(find([named('11, HIGH STREET'), one], address), '1, HIGH STREET');
  }
  assertEquals(find([named('FAIRFIELD HOUSE, FAIRFIELD ROAD')], 'Fairfield House, Fairfield Road, Sandy'), 'FAIRFIELD HOUSE, FAIRFIELD ROAD');
  assertEquals(find([named('1-3, HIGH STREET')], '1 - 3 High Street, Biggleswade, England'), '1-3, HIGH STREET');
  assertEquals(find([named('28A, IVEL ROAD'), named('28, IVEL ROAD')], '28A Ivel Road, Sandy'), '28A, IVEL ROAD');
});

Deno.test('findPremises should match an address written without commas or with a short street word', () => {
  for (const address of ['1 High Street Sandy SG19 1AA', '1 High Street Sandy England', '1 High St, Sandy', '1 High St. Sandy SG19 1AA']) {
    assertEquals(find([named('11, HIGH STREET'), one], address), '1, HIGH STREET');
  }
  assertEquals(find([named('28A, IVEL ROAD'), named('28, IVEL ROAD')], '28A Ivel Rd Sandy'), '28A, IVEL ROAD');
  assertEquals(find([named('2, ST JOHNS ROAD')], '2 St Johns Rd, Sandy'), '2, ST JOHNS ROAD');
  assertEquals(find([named('2, CONSTRUCTOR WAY')], '2 Constructor Way, Sandy'), '2, CONSTRUCTOR WAY');
});

Deno.test('findPremises should match a flat to its own line', () => {
  const block = [named('FLAT 1, 10, HIGH STREET'), named('FLAT 2, 10, HIGH STREET'), named('10, HIGH STREET')];
  assertEquals(find(block, 'Flat 2, 10 High Street, Sandy, SG19 1AA'), 'FLAT 2, 10, HIGH STREET');
});

const ANOTHER_HOME: [listing: string, ofcom: string][] = [
  ['3 High Street, Sandy', '1, HIGH STREET'],
  ['1 Park Road, Sandy', '1, HIGH STREET'],
  ['10 High Street, Flat 2, Sandy', '10, HIGH STREET'],
  ['10 High Street, Flat A, Sandy', '10, HIGH STREET'],
  ['10 High Street, Bedsit, Sandy', '10, HIGH STREET'],
  ['10 High Street, The Coach House, Sandy', '10, HIGH STREET'],
  ['Flat B, 10 High Street, Sandy', 'FLAT A, 10, HIGH STREET'],
  ['First Floor Flat, 10 High Street, Sandy', 'GROUND FLOOR FLAT, 10, HIGH STREET'],
  ['Flat 3, Elm House, Mill Lane, Sandy', 'FLAT 3, OAK HOUSE, MILL LANE'],
  ['28 A High Street, Sandy', '28, HIGH STREET'],
  ['28-A High Street, Sandy', '28, HIGH STREET'],
  ['Ivy Cottage, 10 High Street, Sandy', 'ROSE COTTAGE, 10, HIGH STREET'],
  ['Ivy Cottage, 10 High Street, Sandy', '10, HIGH STREET'],
  ['The Old Rectory Cottage, Church Lane, Sandy', 'THE OLD RECTORY, CHURCH LANE'],
  ['Plot 4, Meadow View, Sandy', '4, MEADOW VIEW'],
  ['10-12 High Street, Sandy', '10, HIGH STREET'],
  ['1, 3 High Street, Sandy', '1-3, HIGH STREET'],
  ['10 High Street, A, Sandy', '10, HIGH STREET'],
  ['10 High Street, The Granary, Sandy', '10, HIGH STREET'],
  ['10 High Street, The Old Bakery, Sandy', '10, HIGH STREET'],
  ['10 High Street, Loft, Sandy', '10, HIGH STREET'],
  ['10 High Street, Top, Sandy', '10, HIGH STREET'],
  ['10 High Street The Granary Sandy', '10, HIGH STREET'],
  ['10 High Street Flat 2 Sandy SG19 1AA', '10, HIGH STREET'],
  ['10 High St Sandy', '10, HIGH ROAD'],
  ['1 High Street Potton', '1, HIGH STREET'],
];

for (const [listing, ofcom] of ANOTHER_HOME) {
  Deno.test(`findPremises should not give "${listing}" the speed of "${ofcom}"`, () => {
    assertEquals(find([named(ofcom)], listing), null);
  });
}

Deno.test('findPremises should say nothing for a building that is split into homes, or a duplicate line', () => {
  assertEquals(find([named('10, HIGH STREET'), named('FLAT A, 10, HIGH STREET')], '10 High Street, Sandy'), null);
  assertEquals(find([one, { ...one }], '1 High Street'), null);
});

Deno.test('findPremises should say nothing without an address on either side', () => {
  assertEquals(find([one], null), null);
  assertEquals(find([named('')], ', ,'), null);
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
