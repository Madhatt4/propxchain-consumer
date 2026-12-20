// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { ownerSide, type DealStall } from '@/services/stall.service';

import type { DealSide } from '@/lib/dealAccess';

export const WAITING_SHOWN = 3;

export interface WaitingOnOthers {
  shown: DealStall[];
  hidden: number;
}

export function waitingOnOthers(stalls: readonly DealStall[], side: DealSide): WaitingOnOthers {
  const others = stalls
    .filter((stall) => stall.owner !== 'none' && ownerSide(stall.owner) !== side)
    .sort((a, b) => b.days - a.days);
  return { shown: others.slice(0, WAITING_SHOWN), hidden: Math.max(0, others.length - WAITING_SHOWN) };
}
