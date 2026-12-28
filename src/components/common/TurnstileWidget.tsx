// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React, { useEffect, useRef, useState } from 'react';

import { loadTurnstile, type TurnstileApi } from '@/lib/turnstile';
import { logger } from '@/utils/logger';

export const TURNSTILE_LOAD_FAILED_MESSAGE =
  "The security check couldn't load. Check your connection or ad blocker, then try again.";

export interface TurnstileWidgetProps {
  siteKey: string | null;
  onToken: (token: string | null) => void;
  resetKey: number;
  className?: string;
}

interface RenderedWidget {
  api: TurnstileApi;
  id: string;
}

interface WidgetHandlers {
  onToken: (token: string | null) => void;
  onFailed: () => void;
}

function renderWidget(api: TurnstileApi, container: HTMLElement, siteKey: string, handlers: WidgetHandlers): string {
  const fail = (): void => {
    handlers.onToken(null);
    handlers.onFailed();
  };
  return api.render(container, {
    sitekey: siteKey,
    callback: (token) => handlers.onToken(token),
    'expired-callback': () => handlers.onToken(null),
    'error-callback': fail,
    'timeout-callback': fail,
  });
}

interface TurnstileRender {
  containerRef: React.RefObject<HTMLDivElement>;
  hasLoadFailed: boolean;
  retry: () => void;
}

type TokenHandler = (token: string | null) => void;

function useTurnstileRender(siteKey: string | null, onToken: TokenHandler, resetKey: number): TurnstileRender {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<RenderedWidget | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!siteKey) return undefined;
    let isCancelled = false;
    loadTurnstile()
      .then((api) => {
        const container = containerRef.current;
        if (isCancelled || !container) return;
        const handlers: WidgetHandlers = {
          onToken: (t) => onTokenRef.current(t),
          onFailed: () => setHasLoadFailed(true),
        };
        widgetRef.current = { api, id: renderWidget(api, container, siteKey, handlers) };
      })
      .catch((error: unknown) => {
        logger.warn('Turnstile could not load', error);
        if (!isCancelled) setHasLoadFailed(true);
      });
    return () => {
      isCancelled = true;
      const widget = widgetRef.current;
      widgetRef.current = null;
      if (widget) widget.api.remove(widget.id);
      onTokenRef.current(null);
    };
  }, [siteKey, attempt]);

  useEffect(() => {
    const widget = widgetRef.current;
    if (resetKey === 0 || !widget) return;
    widget.api.reset(widget.id);
  }, [resetKey]);

  const retry = (): void => {
    setHasLoadFailed(false);
    setAttempt((a) => a + 1);
  };

  return { containerRef, hasLoadFailed, retry };
}

const TurnstileWidget: React.FC<TurnstileWidgetProps> = ({ siteKey, onToken, resetKey, className }) => {
  const { containerRef, hasLoadFailed, retry } = useTurnstileRender(siteKey, onToken, resetKey);

  if (!siteKey) return null;
  return (
    <div className={className}>
      <div ref={containerRef} data-testid="turnstile-widget" />
      {hasLoadFailed && (
        <div role="alert" className="mt-2 text-sm text-[#9A3412]">
          <p>{TURNSTILE_LOAD_FAILED_MESSAGE}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-1 inline-flex min-h-11 items-center font-medium text-[#0F766E] underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
};

export default TurnstileWidget;
