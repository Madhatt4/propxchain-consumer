// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React, { useEffect, useRef, useState } from 'react';

import TurnstileLoadFailed from '@/components/common/TurnstileLoadFailed';
import { APP_CHECK_LOAD_TIMEOUT_MS, appCheckUrl, readAppCheckMessage } from '@/lib/appCheckFrame';

interface AppTurnstileFrameProps {
  siteKey: string;
  onToken: (token: string | null) => void;
  resetKey: number;
  className?: string;
}

const AppTurnstileFrame: React.FC<AppTurnstileFrameProps> = ({ siteKey, onToken, resetKey, className }) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const fail = (): void => {
      onTokenRef.current(null);
      setHasLoadFailed(true);
    };
    setHasLoadFailed(false);
    const loadTimer = setTimeout(fail, APP_CHECK_LOAD_TIMEOUT_MS);

    const onMessage = (event: MessageEvent): void => {
      const message = readAppCheckMessage(event, frameRef.current?.contentWindow ?? null);
      if (!message) return;
      clearTimeout(loadTimer);
      if (message.status === 'failed') return fail();
      if (message.status === 'expired') return onTokenRef.current(null);
      setHasLoadFailed(false);
      if (message.status === 'token') onTokenRef.current(message.token);
    };

    window.addEventListener('message', onMessage);
    return () => {
      clearTimeout(loadTimer);
      window.removeEventListener('message', onMessage);
      onTokenRef.current(null);
    };
  }, [siteKey, attempt, resetKey]);

  return (
    <div className={className}>
      <iframe
        key={`${attempt}-${resetKey}`}
        ref={frameRef}
        src={appCheckUrl(siteKey)}
        title="Security check"
        data-testid="app-turnstile-frame"
        className="block h-[70px] w-[300px] max-w-full border-0"
      />
      {hasLoadFailed && <TurnstileLoadFailed onRetry={() => setAttempt((a) => a + 1)} />}
    </div>
  );
};

export default AppTurnstileFrame;
