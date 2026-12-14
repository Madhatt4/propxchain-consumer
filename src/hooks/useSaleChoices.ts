// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useCallback, useEffect, useRef, useState } from 'react';

import { loadSaleChoices } from '@/services/moveLink.service';
import { usePrincipalId } from '@/stores/authStore';

import type { MoveDeal, SaleChoices } from '@/lib/moveLinks';

export type SaleChoicesState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; choices: SaleChoices<MoveDeal> };

export interface SaleChoicesHandle {
  state: SaleChoicesState;
  reload: () => Promise<void>;
}

export function useSaleChoices(purchaseId: string, isWanted: boolean): SaleChoicesHandle {
  const principalId = usePrincipalId();
  const [state, setState] = useState<SaleChoicesState>({ kind: 'idle' });
  const latestRequest = useRef(0);

  const reload = useCallback(async (): Promise<void> => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    setState((current) => (current.kind === 'ready' ? current : { kind: 'loading' }));
    try {
      const choices = await loadSaleChoices(purchaseId, principalId);
      if (latestRequest.current === request) setState({ kind: 'ready', choices });
    } catch {
      if (latestRequest.current === request) setState({ kind: 'error' });
    }
  }, [purchaseId, principalId]);

  useEffect(() => {
    if (isWanted) void reload();
  }, [isWanted, reload]);

  return { state, reload };
}
