// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect } from 'vitest';
import {
  broadbandFromAnswer, floodRiskFromReport, listedBuildingFromReport, publicRecordFacts, saleMatchesAddress, seedRecords, tenureFromSales,
} from '../materialInfoFromRecords';
import { emptyMaterialInfo } from '../materialInfo';
import type { PriceSale, PropertyIntelligenceReport } from '@/services/propertyIntelligenceService';

function report(patch: Partial<PropertyIntelligenceReport>): PropertyIntelligenceReport {
  return {
    floodZone: null, surfaceWater: null, heritage: null, pricePaid: null, coordinateSource: 'os-open-uprn',
    titleBoundary: { wkt4326: 'POLYGON((0 0,1 0,1 1,0 0))' }, ...patch,
  } as PropertyIntelligenceReport;
}
const heritage = (listed: Array<{ grade?: string | null }>, conservation = 0) =>
  ({ listedBuildings: listed, conservationAreas: Array.from({ length: conservation }, () => ({})), status: 'none' }) as unknown as PropertyIntelligenceReport['heritage'];
const sale = (patch: Partial<PriceSale>): PriceSale =>
  ({ amount: 300000, date: '2020-01-01', paon: '1', street: 'HIGH STREET', propertyType: 'detached', saon: null, tenure: 'freehold', ...patch });

describe('floodRiskFromReport', () => {
  it('should give High for flood zone 3 whatever the surface water band', () => {
    expect(floodRiskFromReport(report({ floodZone: { zones: [], status: 'zone_3' }, surfaceWater: { band: 'very_low', confidence: null } }))).toBe('High');
  });
  it('should give Medium for flood zone 2 with no surface water answer', () => {
    expect(floodRiskFromReport(report({ floodZone: { zones: [], status: 'zone_2' } }))).toBe('Medium');
  });
  it('should take the surface water band when it is worse than the zone', () => {
    expect(floodRiskFromReport(report({ floodZone: { zones: [], status: 'none' }, surfaceWater: { band: 'medium', confidence: 2 } }))).toBe('Medium');
  });
  it('should give Very low when outside the zones and surface water is very low', () => {
    expect(floodRiskFromReport(report({ floodZone: { zones: [], status: 'none' }, surfaceWater: { band: 'very_low', confidence: null } }))).toBe('Very low');
  });
  it('should say nothing when only the zone answered and it is outside zones 2 and 3', () => {
    expect(floodRiskFromReport(report({ floodZone: { zones: [], status: 'none' } }))).toBeUndefined();
  });
  it('should say nothing when the flood zone lookup failed, even with a surface water band', () => {
    expect(floodRiskFromReport(report({ surfaceWater: { band: 'very_low', confidence: null } }))).toBeUndefined();
  });
  it('should say nothing when the flood zone could not be read', () => {
    expect(floodRiskFromReport(report({ floodZone: { zones: [], status: 'zone_present' }, surfaceWater: { band: 'low', confidence: null } }))).toBeUndefined();
  });
  it('should say nothing when neither source answered', () => {
    expect(floodRiskFromReport(report({}))).toBeUndefined();
  });
});

describe('listedBuildingFromReport', () => {
  it('should give None on an exact pin with no listed building', () => {
    expect(listedBuildingFromReport(report({ heritage: heritage([]) }))).toBe('None');
  });
  it('should give the highest grade found', () => {
    expect(listedBuildingFromReport(report({ heritage: heritage([{ grade: 'II' }, { grade: 'II*' }]) }))).toBe('Grade II*');
  });
  it('should say nothing on a postcode centroid, which may sit on a neighbour', () => {
    expect(listedBuildingFromReport(report({ heritage: heritage([]), coordinateSource: 'postcode-centroid' }))).toBeUndefined();
  });
  it('should say nothing on an exact pin without a title boundary', () => {
    expect(listedBuildingFromReport(report({ heritage: heritage([]), titleBoundary: null }))).toBeUndefined();
  });
  it('should say nothing when the title boundary was too long and a bounding box was searched', () => {
    const longWkt = 'POLYGON((' + '0 0,'.repeat(600) + '0 0))';
    expect(listedBuildingFromReport(report({ heritage: heritage([{ grade: 'II' }]), titleBoundary: { wkt4326: longWkt } as PropertyIntelligenceReport['titleBoundary'] }))).toBeUndefined();
  });
  it('should say nothing when a listing has no recognisable grade', () => {
    expect(listedBuildingFromReport(report({ heritage: heritage([{ grade: null }]) }))).toBeUndefined();
  });
});

describe('tenure from Land Registry sales', () => {
  it('should match a house sale to its address line', () => {
    expect(saleMatchesAddress(sale({}), '1 High Street, Sandy')).toBe(true);
  });
  it('should not match a flat sale to the house at the same number', () => {
    expect(saleMatchesAddress(sale({ saon: 'FLAT 2' }), '1 High Street')).toBe(false);
  });
  it('should not match 11 High Street to a sale at 1 High Street', () => {
    expect(saleMatchesAddress(sale({}), '11 High Street')).toBe(false);
  });
  it('should not match a different property whose name starts the same', () => {
    expect(saleMatchesAddress(sale({}), '1 High Street Mews')).toBe(false);
  });
  it('should match a flat written with commas', () => {
    expect(saleMatchesAddress(sale({ saon: 'FLAT 2' }), 'Flat 2, 1 High Street, Sandy')).toBe(true);
  });
  it('should take the newest matching sale', () => {
    const sales = [sale({ date: '2001-01-01', tenure: 'leasehold' }), sale({ date: '2019-05-01', tenure: 'freehold' })];
    expect(tenureFromSales(sales, '1 High Street')).toBe('freehold');
  });
  it('should give nothing when no sale matches', () => {
    expect(tenureFromSales([sale({ paon: '5' })], '1 High Street')).toBeUndefined();
  });
});

describe('publicRecordFacts', () => {
  it('should leave out every fact the records could not answer', () => {
    expect(publicRecordFacts(report({ coordinateSource: 'postcode-centroid' }), '1 High Street')).toEqual({});
  });
  it('should gather the facts the records did answer', () => {
    const facts = publicRecordFacts(report({
      heritage: heritage([], 1),
      floodZone: { zones: [], status: 'zone_2' },
      pricePaid: { sales: [sale({})], averagePrice: null, latestSale: null },
    }), '1 High Street');
    expect(facts).toEqual({ tenure: 'freehold', floodRisk: 'Medium', conservationArea: true, listedBuilding: 'None' });
  });
});

describe('conservation area from public records', () => {
  it('should say nothing on a postcode centroid', () => {
    expect(publicRecordFacts(report({ heritage: heritage([], 0), coordinateSource: 'postcode-centroid' }), null)).toEqual({});
  });
});

describe('seedRecords', () => {
  it('should bring back only values saved from public records', () => {
    const info = { ...emptyMaterialInfo(), floodRisk: { value: 'Low', source: 'records' as const }, listedBuilding: { value: 'None', source: 'agent' as const } };
    expect(seedRecords(info)).toEqual({ floodRisk: 'Low' });
  });
});

describe('broadbandFromAnswer', () => {
  it('should name the speeds and say they are an Ofcom estimate', () => {
    expect(broadbandFromAnswer({ maxDownMbps: 1800, maxUpMbps: 220 })).toBe('Up to 1,800 Mbps download, 220 Mbps upload (Ofcom estimate)');
  });
  it('should leave the upload speed out when Ofcom has none', () => {
    expect(broadbandFromAnswer({ maxDownMbps: 24, maxUpMbps: null })).toBe('Up to 24 Mbps download (Ofcom estimate)');
  });
  it('should say nothing without an answer', () => {
    expect(broadbandFromAnswer('no-match')).toBeUndefined();
    expect(broadbandFromAnswer('unavailable')).toBeUndefined();
  });
  it('should come back from a saved listing', () => {
    const saved = { ...emptyMaterialInfo(), broadband: { value: 'Up to 24 Mbps download (Ofcom estimate)', source: 'records' as const } };
    expect(seedRecords(saved)).toEqual({ broadband: 'Up to 24 Mbps download (Ofcom estimate)' });
  });
});
