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

export function useReportBroadband(postcode: string | null, addressLine: string | null | undefined, isEnabled: boolean): UseReportBroadbandResult {
  const isSignedIn = useAuthStore((state) => state.isAuthenticated);
  const [answer, setAnswer] = useState<ReportBroadband | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const address = addressLine?.trim() ?? '';

  useEffect(() => {
    if (!isEnabled || !postcode) {
      setAnswer(undefined);
      return;
    }
    if (!isSignedIn) {
      setAnswer('signed-out');
      return;
    }
    if (!address) {
      setAnswer('no-match');
      return;
    }
    let isCancelled = false;
    setAnswer('checking');
    void lookupBroadband({ postcode, address }).then((result) => {
      if (!isCancelled) setAnswer(result);
    });
    return (): void => {
      isCancelled = true;
    };
  }, [postcode, address, isSignedIn, isEnabled, attempt]);

  const retry = useCallback((): void => setAttempt((n) => n + 1), []);
  return { broadband: answer, retry };
}
