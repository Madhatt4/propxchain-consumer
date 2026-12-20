// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { routeStagesOf } from '../transaction/flow/routeStages';

import type { StageConfig } from '@/types/stage.types';

export type RouteSegmentState = 'done' | 'current' | 'todo';

export interface RouteSegment {
  id: string;
  title: string;
  state: RouteSegmentState;
}

export interface RouteSummary {
  segments: RouteSegment[];
  position: number;
  total: number;
  currentTitle: string | null;
}

const segmentState = (stage: StageConfig, isFirstOpen: boolean): RouteSegmentState => {
  if (stage.status === 'completed') return 'done';
  return isFirstOpen ? 'current' : 'todo';
};

export function summariseRoute(stages: StageConfig[]): RouteSummary {
  const route = routeStagesOf(stages);
  const firstOpenIndex = route.findIndex((stage) => stage.status !== 'completed');
  const segments = route.map((stage, index) => ({
    id: stage.id,
    title: stage.title,
    state: segmentState(stage, index === firstOpenIndex),
  }));
  const done = segments.filter((segment) => segment.state === 'done').length;
  const total = segments.length;
  return {
    segments,
    position: firstOpenIndex === -1 ? total : done + 1,
    total,
    currentTitle: firstOpenIndex === -1 ? null : segments[firstOpenIndex].title,
  };
}

export function routeHeadline(summary: RouteSummary): string {
  if (summary.total === 0) return '';
  if (summary.currentTitle === null) return `All ${summary.total} stages done`;
  return `Stage ${summary.position} of ${summary.total} · ${summary.currentTitle}`;
}
