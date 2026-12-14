// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useEffect, useState } from 'react';

import { moveBriefOf, type MoveBrief } from '@/lib/moveBrief';
import { getNextStep, type NextStepRecommendation } from '@/services/next-step.service';

export type MoveBriefState = { kind: 'loading' } | { kind: 'ready'; brief: MoveBrief };

async function stepFor(dealId: string): Promise<NextStepRecommendation | null> {
  const result = await getNextStep(dealId);
  return 'ok' in result ? result.ok : null;
}

export function useMoveBrief(saleId: string, purchaseId: string, refreshKey: number | string = 0): MoveBriefState {
  const [state, setState] = useState<MoveBriefState>({ kind: 'loading' });

  useEffect(() => {
    let isCurrent = true;
    void Promise.all([stepFor(saleId), stepFor(purchaseId)]).then(([sale, purchase]) => {
      if (isCurrent) setState({ kind: 'ready', brief: moveBriefOf({ sale, purchase }) });
    });
    return () => {
      isCurrent = false;
    };
  }, [saleId, purchaseId, refreshKey]);

  return state;
}
