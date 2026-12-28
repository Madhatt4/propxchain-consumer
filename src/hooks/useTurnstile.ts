// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useCallback, useMemo, useState } from 'react';

import { turnstileSiteKey } from '@/lib/turnstile';
import type { TurnstileWidgetProps } from '@/components/common/TurnstileWidget';

export interface TurnstileState {
  token: string | undefined;
  isRequired: boolean;
  canSubmit: boolean;
  reset: () => void;
  widgetProps: TurnstileWidgetProps;
}

export function useTurnstile(): TurnstileState {
  const siteKey = turnstileSiteKey();
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);

  const onToken = useCallback((next: string | null): void => setToken(next), []);
  const reset = useCallback((): void => {
    setToken(null);
    setResetKey((k) => k + 1);
  }, []);

  const widgetProps = useMemo<TurnstileWidgetProps>(
    () => ({ siteKey, onToken, resetKey }),
    [siteKey, onToken, resetKey],
  );

  const isRequired = siteKey !== null;
  return {
    token: token ?? undefined,
    isRequired,
    canSubmit: !isRequired || token !== null,
    reset,
    widgetProps,
  };
}
