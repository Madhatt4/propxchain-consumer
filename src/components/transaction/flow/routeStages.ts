// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { StageConfig } from '../../../types/stage.types';

const SIDEBAR_ONLY_STAGE_IDS: ReadonlySet<string> = new Set(['seller-4']);

export const BUYER_SIDE_STAGE_ORDER = 4;

export function routeStagesOf(stages: StageConfig[]): StageConfig[] {
  return stages.filter((stage) => !SIDEBAR_ONLY_STAGE_IDS.has(stage.id));
}

const SELLERS_PACK_TITLE = 'Seller’s pack';

export function salesPackTitleFor(journey: string | null | undefined): string | undefined {
  return journey === 'buyer' ? SELLERS_PACK_TITLE : undefined;
}

interface PackProgress {
  done: number;
  total: number;
}

export function salesPackSummaryOf(readiness: PackProgress | undefined): string {
  if (!readiness) return '…';
  return readiness.done === readiness.total ? 'Complete' : `${readiness.done} of ${readiness.total}`;
}
