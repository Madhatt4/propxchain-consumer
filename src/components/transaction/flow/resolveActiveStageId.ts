// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { BUYER_SIDE_TAB_ID, SALES_PACK_TAB_ID } from './StageTabs';
import type { JourneyRole, StageConfig } from '../../../types/stage.types';

export function resolveActiveStageId(
  chosenStageId: string | null,
  journey: JourneyRole,
  stages: Pick<StageConfig, 'id' | 'status'>[],
): string | null {
  const isSeller = journey === 'seller';
  if (chosenStageId === SALES_PACK_TAB_ID) return chosenStageId;
  if (chosenStageId === BUYER_SIDE_TAB_ID && isSeller) return chosenStageId;
  if (chosenStageId && stages.some((s) => s.id === chosenStageId)) return chosenStageId;
  if (isSeller) return SALES_PACK_TAB_ID;
  return stages.find((s) => s.status === 'active')?.id ?? stages[0]?.id ?? null;
}
