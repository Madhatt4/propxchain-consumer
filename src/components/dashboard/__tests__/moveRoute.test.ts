// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it } from 'vitest';

import { routeHeadline, summariseRoute } from '../moveRoute';

import type { StageConfig, StageStatus } from '@/types/stage.types';

const stage = (id: string, order: number, status: StageStatus): StageConfig => ({
  id,
  order,
  title: `Title ${id}`,
  description: '',
  status,
  journeyRole: 'seller',
  prerequisiteStageIds: [],
  hasProviderMarketplace: false,
  serviceMode: 'mock',
});

describe('summariseRoute', () => {
  it('should mark the first open stage as current and count the stages before it as done', () => {
    const summary = summariseRoute([stage('a', 1, 'completed'), stage('b', 2, 'active'), stage('c', 3, 'locked')]);

    expect(summary.segments.map((s) => s.state)).toEqual(['done', 'current', 'todo']);
    expect(summary.position).toBe(2);
    expect(summary.total).toBe(3);
    expect(summary.currentTitle).toBe('Title b');
  });

  it('should number the current stage by its place on the route when a later stage is already done', () => {
    const summary = summariseRoute([stage('a', 1, 'active'), stage('b', 2, 'completed'), stage('c', 3, 'locked')]);

    expect(summary.position).toBe(1);
    expect(routeHeadline(summary)).toBe('Stage 1 of 3 · Title a');
  });

  it('should leave the sidebar-only stage out of the route', () => {
    const summary = summariseRoute([stage('seller-4', 4, 'locked'), stage('x', 5, 'active')]);

    expect(summary.segments.map((s) => s.id)).toEqual(['x']);
  });

  it('should report every stage done when nothing is left open', () => {
    const summary = summariseRoute([stage('a', 1, 'completed'), stage('b', 2, 'completed')]);

    expect(summary.currentTitle).toBeNull();
    expect(routeHeadline(summary)).toBe('All 2 stages done');
  });

  it('should return an empty headline for a route with no stages', () => {
    expect(routeHeadline(summariseRoute([]))).toBe('');
  });
});

describe('routeHeadline', () => {
  it('should read as stage position of total with the current title', () => {
    const summary = summariseRoute([stage('a', 1, 'completed'), stage('b', 2, 'active')]);

    expect(routeHeadline(summary)).toBe('Stage 2 of 2 · Title b');
  });
});
