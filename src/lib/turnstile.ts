// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

export const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export interface TurnstileRenderOptions {
  sitekey: string;
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
  'timeout-callback': () => void;
}

export interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

interface TurnstileWindow {
  turnstile?: TurnstileApi;
}

type TurnstileEnv = Readonly<Record<string, string | undefined>>;

export function turnstileSiteKey(env: TurnstileEnv = import.meta.env): string | null {
  const key = env.VITE_TURNSTILE_SITE_KEY?.trim();
  return key ? key : null;
}

export const TURNSTILE_LOAD_TIMEOUT_MS = 10_000;

let scriptLoad: Promise<TurnstileApi> | null = null;

function turnstileFromWindow(): TurnstileApi | undefined {
  return (window as unknown as TurnstileWindow).turnstile;
}

export function loadTurnstile(
  doc: Document = document,
  timeoutMs: number = TURNSTILE_LOAD_TIMEOUT_MS,
): Promise<TurnstileApi> {
  const ready = turnstileFromWindow();
  if (ready) return Promise.resolve(ready);
  if (scriptLoad) return scriptLoad;
  scriptLoad = new Promise<TurnstileApi>((resolve, reject) => {
    const script = doc.createElement('script');
    const fail = (reason: string): void => {
      clearTimeout(timer);
      script.onload = null;
      script.onerror = null;
      scriptLoad = null;
      script.remove();
      reject(new Error(reason));
    };
    const timer = setTimeout(() => fail('Turnstile script timed out'), timeoutMs);
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.onload = (): void => {
      const api = turnstileFromWindow();
      if (!api) return fail('Turnstile loaded without its API');
      clearTimeout(timer);
      resolve(api);
    };
    script.onerror = (): void => fail('Turnstile script failed to load');
    doc.head.appendChild(script);
  });
  return scriptLoad;
}
