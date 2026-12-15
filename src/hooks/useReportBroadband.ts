// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useCallback, useEffect, useState } from 'react';

import { lookupBroadband, type BroadbandAnswer } from '../services/broadband.service';
import { useAuthStore } from '../stores/authStore';

export type ReportBroadband = BroadbandAnswer | 'signed-out' | 'checking';

export interface UseReportBroadbandResult {
  broadband: ReportBroadband | undefined;
  retry: () => void;
}

interface HeldAnswer {
  key: string;
  answer: BroadbandAnswer;
}

export function useReportBroadband(postcode: string | null, addressLine: string | null | undefined, isEnabled: boolean): UseReportBroadbandResult {
  const isSignedIn = useAuthStore((state) => state.isAuthenticated);
  const [held, setHeld] = useState<HeldAnswer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const address = addressLine?.trim() ?? '';
  const shouldAsk = isEnabled && Boolean(postcode) && isSignedIn && address !== '';
  const key = `${postcode ?? ''}|${address}|${attempt}`;

  useEffect(() => {
    if (!shouldAsk || !postcode) return;
    let isCancelled = false;
    void lookupBroadband({ postcode, address }).then((answer) => {
      if (!isCancelled) setHeld({ key, answer });
    });
    return (): void => {
      isCancelled = true;
    };
  }, [shouldAsk, postcode, address, key]);

  const retry = useCallback((): void => setAttempt((n) => n + 1), []);
  if (!isEnabled || !postcode) return { broadband: undefined, retry };
  if (!isSignedIn) return { broadband: 'signed-out', retry };
  if (!address) return { broadband: 'no-match', retry };
  return { broadband: held?.key === key ? held.answer : 'checking', retry };
}
