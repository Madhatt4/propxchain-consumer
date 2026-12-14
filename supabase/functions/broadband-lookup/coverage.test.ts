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

Deno.test('findPremises should match on the UPRN first', () => {
  assertEquals(findPremises([depot, one], '11', '2 Park Road'), one);
});

Deno.test('findPremises should match the whole address, with or without the town after it', () => {
  assertEquals(findPremises([eleven, one], null, '1 High Street'), one);
  assertEquals(findPremises([eleven, one], null, '1 High Street, Sandy'), one);
});

Deno.test('findPremises should use the address when Ofcom does not hold the UPRN', () => {
  assertEquals(findPremises([one], '999', '1 High Street'), one);
});

Deno.test('findPremises should say nothing rather than guess a neighbour', () => {
  assertEquals(findPremises([one, eleven], null, '3 High Street'), null);
  assertEquals(findPremises([one, eleven], null, null), null);
  assertEquals(findPremises([one, { ...one, UPRN: 13 }], null, '1 High Street'), null);
  assertEquals(findPremises([{ UPRN: 1 }], null, ', ,'), null);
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
