// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it } from 'vitest';

import { routeStagesOf, salesPackSummaryOf, salesPackTitleFor } from '../routeStages';

import type { StageConfig } from '../../../../types/stage.types';

const stage = (id: string): StageConfig => ({ id, order: 1, title: id, status: 'active' }) as StageConfig;

describe('routeStagesOf', () => {
  it('should leave the buyer progress stage off the route', () => {
    expect(routeStagesOf([stage('seller-3'), stage('seller-4'), stage('seller-5')]).map((s) => s.id)).toEqual(['seller-3', 'seller-5']);
  });

  it('should keep every buyer stage', () => {
    expect(routeStagesOf([stage('buyer-3'), stage('buyer-4')])).toHaveLength(2);
  });
});

describe('salesPackSummaryOf', () => {
  it('should hold the place while the pack is loading', () => {
    expect(salesPackSummaryOf(undefined)).toBe('…');
  });

  it('should count what is done while the pack is being put together', () => {
    expect(salesPackSummaryOf({ done: 6, total: 9 })).toBe('6 of 9');
  });

  it('should say complete when everything is in', () => {
    expect(salesPackSummaryOf({ done: 9, total: 9 })).toBe('Complete');
  });
});

describe('salesPackTitleFor', () => {
  it('should name the pack as the seller’s on a purchase', () => {
    expect(salesPackTitleFor('buyer')).toBe('Seller’s pack');
  });

  it.each(['seller', null, undefined])('should keep the usual name for %s', (journey) => {
    expect(salesPackTitleFor(journey)).toBeUndefined();
  });
});
