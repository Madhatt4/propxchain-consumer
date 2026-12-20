// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useEffect, useState } from 'react';

import { loadDealStage, loadDealStalls, type DealStage, type DealStall } from '@/services/stall.service';

export interface MoveStalls {
  stalls: DealStall[];
  stage: DealStage | null;
  isReady: boolean;
}

const PENDING: MoveStalls = { stalls: [], stage: null, isReady: false };

export function useMoveStalls(txId: string): MoveStalls {
  const [state, setState] = useState<MoveStalls>(PENDING);
  useEffect(() => {
    let active = true;
    setState(PENDING);
    Promise.all([loadDealStalls(txId), loadDealStage(txId)])
      .then(([stalls, stage]) => {
        if (active) setState({ stalls, stage, isReady: true });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [txId]);
  return state;
}
