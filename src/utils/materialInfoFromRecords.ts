// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { MAX_GEOMETRY_WKT_LENGTH } from '@/services/propertyIntelligenceService';
import type { PriceSale, PropertyIntelligenceReport } from '@/services/propertyIntelligenceService';
import type { BroadbandCoverage } from '@/services/broadband.service';
import type { SurfaceWaterBand } from '@/services/groundRiskService';
import type { MaterialInfo, PublicRecordFacts } from '@/types/materialInfo.types';

const FLOOD_LABELS = ['Very low', 'Low', 'Medium', 'High'] as const;
const SURFACE_WATER_RANK: Record<SurfaceWaterBand, number> = { very_low: 0, low: 1, medium: 2, high: 3 };
const FLOOD_ZONE_RANK: Record<'none' | 'zone_2' | 'zone_3', number> = { none: 0, zone_2: 2, zone_3: 3 };
const MEDIUM_RANK = 2;
const LISTED_GRADES_HIGHEST_FIRST = ['I', 'II*', 'II'];
const RECORD_KEYS: readonly (keyof PublicRecordFacts)[] = ['tenure', 'floodRisk', 'conservationArea', 'listedBuilding', 'broadband'];

export function floodRiskFromReport(report: PropertyIntelligenceReport): string | undefined {
  const zone = report.floodZone?.status;
  if (!zone || zone === 'zone_present') return undefined;
  const zoneRank = FLOOD_ZONE_RANK[zone];
  const surfaceRank = report.surfaceWater ? SURFACE_WATER_RANK[report.surfaceWater.band] : null;
  if (surfaceRank === null && zoneRank < MEDIUM_RANK) return undefined;
  return FLOOD_LABELS[Math.max(zoneRank, surfaceRank ?? 0)];
}

function gradeOf(raw: string | null | undefined): string | null {
  const grade = (raw ?? '').replace(/^grade\s*/i, '').trim().toUpperCase();
  return LISTED_GRADES_HIGHEST_FIRST.includes(grade) ? grade : null;
}

function searchedOnTitlePolygon(report: PropertyIntelligenceReport): boolean {
  const boundary = report.titleBoundary;
  return report.coordinateSource === 'os-open-uprn' && !!boundary && boundary.wkt4326.length <= MAX_GEOMETRY_WKT_LENGTH;
}

export function listedBuildingFromReport(report: PropertyIntelligenceReport): string | undefined {
  if (!report.heritage || !searchedOnTitlePolygon(report)) return undefined;
  const listed = report.heritage.listedBuildings;
  if (listed.length === 0) return 'None';
  const grades = listed.map((entity) => gradeOf(entity.grade)).filter((g): g is string => g !== null);
  const highest = LISTED_GRADES_HIGHEST_FIRST.find((g) => grades.includes(g));
  return highest ? `Grade ${highest}` : undefined;
}

function normaliseAddress(text: string | null | undefined): string {
  return (text ?? '').toLowerCase().replace(/[^a-z0-9*]+/g, ' ').trim();
}

export function saleMatchesAddress(sale: PriceSale, addressLine: string): boolean {
  const saleAddress = normaliseAddress([sale.saon, sale.paon, sale.street].filter(Boolean).join(' '));
  if (!sale.street || !saleAddress) return false;
  const parts = addressLine.split(',');
  return parts.some((_, i) => normaliseAddress(parts.slice(0, i + 1).join(' ')) === saleAddress);
}

export function tenureFromSales(sales: PriceSale[], addressLine: string | null | undefined): string | undefined {
  if (!addressLine) return undefined;
  const newestFirst = [...sales].sort((a, b) => b.date.localeCompare(a.date));
  const match = newestFirst.find((sale) => sale.tenure && saleMatchesAddress(sale, addressLine));
  return match?.tenure ?? undefined;
}

export function broadbandFromCoverage(coverage: BroadbandCoverage | null): string | undefined {
  if (!coverage) return undefined;
  const mbps = (speed: number): string => `${speed.toLocaleString('en-GB')} Mbps`;
  const upload = coverage.maxUpMbps === null ? '' : `, ${mbps(coverage.maxUpMbps)} upload`;
  return `Up to ${mbps(coverage.maxDownMbps)} download${upload} (Ofcom estimate)`;
}

export function publicRecordFacts(
  report: PropertyIntelligenceReport,
  addressLine: string | null | undefined,
  broadband: BroadbandCoverage | null = null,
): PublicRecordFacts {
  const facts: PublicRecordFacts = {
    tenure: tenureFromSales(report.pricePaid?.sales ?? [], addressLine),
    floodRisk: floodRiskFromReport(report),
    conservationArea: report.heritage && report.coordinateSource === 'os-open-uprn' ? report.heritage.conservationAreas.length > 0 : undefined,
    listedBuilding: listedBuildingFromReport(report),
    broadband: broadbandFromCoverage(broadband),
  };
  return Object.fromEntries(Object.entries(facts).filter(([, v]) => v !== undefined)) as PublicRecordFacts;
}

export function seedRecords(info: MaterialInfo): PublicRecordFacts {
  const facts: Record<string, unknown> = {};
  RECORD_KEYS.forEach((key) => {
    if (info[key].source === 'records' && info[key].value !== null) facts[key] = info[key].value;
  });
  return facts as PublicRecordFacts;
}
