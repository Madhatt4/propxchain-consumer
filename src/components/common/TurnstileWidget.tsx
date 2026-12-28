// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React, { useEffect, useRef } from 'react';

import { loadTurnstile, type TurnstileApi } from '@/lib/turnstile';
import { logger } from '@/utils/logger';

export interface TurnstileWidgetProps {
  siteKey: string | null;
  onToken: (token: string | null) => void;
  resetKey: number;
  className?: string;
}

function renderWidget(
  api: TurnstileApi,
  container: HTMLElement,
  siteKey: string,
  onToken: (token: string | null) => void,
): string {
  const clear = (): void => onToken(null);
  return api.render(container, {
    sitekey: siteKey,
    callback: (token) => onToken(token),
    'expired-callback': clear,
    'error-callback': clear,
    'timeout-callback': clear,
  });
}

const TurnstileWidget: React.FC<TurnstileWidgetProps> = ({ siteKey, onToken, resetKey, className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<{ api: TurnstileApi; id: string } | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!siteKey) return undefined;
    let isCancelled = false;
    loadTurnstile()
      .then((api) => {
        const container = containerRef.current;
        if (isCancelled || !container) return;
        const id = renderWidget(api, container, siteKey, (token) => onTokenRef.current(token));
        widgetRef.current = { api, id };
      })
      .catch((error: unknown) => logger.warn('Turnstile could not load', error));
    return () => {
      isCancelled = true;
      const widget = widgetRef.current;
      widgetRef.current = null;
      if (widget) widget.api.remove(widget.id);
    };
  }, [siteKey]);

  useEffect(() => {
    const widget = widgetRef.current;
    if (resetKey === 0 || !widget) return;
    widget.api.reset(widget.id);
  }, [resetKey]);

  if (!siteKey) return null;
  return <div ref={containerRef} className={className} data-testid="turnstile-widget" />;
};

export default TurnstileWidget;
