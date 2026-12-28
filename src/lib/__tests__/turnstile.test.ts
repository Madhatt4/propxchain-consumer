// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, afterEach, vi } from 'vitest';

import { loadTurnstile, TURNSTILE_LOAD_TIMEOUT_MS, TURNSTILE_SCRIPT_SRC, turnstileSiteKey } from '../turnstile';

describe('turnstileSiteKey', () => {
  it('should return null when the key is unset or blank', () => {
    expect(turnstileSiteKey({})).toBeNull();
    expect(turnstileSiteKey({ VITE_TURNSTILE_SITE_KEY: '   ' })).toBeNull();
  });

  it('should return the trimmed key when set', () => {
    expect(turnstileSiteKey({ VITE_TURNSTILE_SITE_KEY: ' 0x4AAA ' })).toBe('0x4AAA');
  });
});

interface FakeScript {
  src: string;
  async: boolean;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  remove: () => void;
}

function fakeDocument(): { doc: Document; scripts: FakeScript[] } {
  const scripts: FakeScript[] = [];
  const doc = {
    createElement: (): FakeScript => ({ src: '', async: false, onload: null, onerror: null, remove: () => undefined }),
    head: { appendChild: (script: FakeScript): void => { scripts.push(script); } },
  } as unknown as Document;
  return { doc, scripts };
}

const fakeApi = { render: (): string => 'w', reset: (): void => undefined, remove: (): void => undefined };

describe('loadTurnstile', () => {
  afterEach(() => {
    vi.useRealTimers();
    delete (window as unknown as { turnstile?: unknown }).turnstile;
  });

  it('should give up after about ten seconds and let a retry load afresh', async () => {
    vi.useFakeTimers();
    const { doc, scripts } = fakeDocument();

    const hung = loadTurnstile(doc);
    const outcome = expect(hung).rejects.toThrow('Turnstile script timed out');
    vi.advanceTimersByTime(TURNSTILE_LOAD_TIMEOUT_MS);
    await outcome;

    expect(TURNSTILE_LOAD_TIMEOUT_MS).toBe(10_000);
    const retry = loadTurnstile(doc);
    expect(scripts).toHaveLength(2);
    scripts[1].onerror?.();
    await expect(retry).rejects.toThrow('Turnstile script failed to load');
  });

  it('should refuse and allow a retry when the script fails to load', async () => {
    const { doc, scripts } = fakeDocument();

    const failed = loadTurnstile(doc);
    scripts[0].onerror?.();
    await expect(failed).rejects.toThrow('Turnstile script failed to load');

    const retry = loadTurnstile(doc);
    expect(scripts).toHaveLength(2);
    scripts[1].onerror?.();
    await expect(retry).rejects.toThrow('Turnstile script failed to load');
  });

  it('should refuse and allow a retry when the script loads without the Turnstile API', async () => {
    const { doc, scripts } = fakeDocument();

    const failed = loadTurnstile(doc);
    scripts[0].onload?.();
    await expect(failed).rejects.toThrow('Turnstile loaded without its API');

    const retry = loadTurnstile(doc);
    expect(scripts).toHaveLength(2);
    scripts[1].onerror?.();
    await expect(retry).rejects.toThrow('Turnstile script failed to load');
  });

  it('should inject the explicit-render script once and resolve with the API on load', async () => {
    const { doc, scripts } = fakeDocument();

    const first = loadTurnstile(doc);
    const second = loadTurnstile(doc);
    expect(scripts).toHaveLength(1);
    expect(scripts[0].src).toBe(TURNSTILE_SCRIPT_SRC);

    (window as unknown as { turnstile: typeof fakeApi }).turnstile = fakeApi;
    scripts[0].onload?.();

    await expect(first).resolves.toBe(fakeApi);
    await expect(second).resolves.toBe(fakeApi);
  });

  it('should resolve straight away when the API is already on the page', async () => {
    const { doc, scripts } = fakeDocument();
    (window as unknown as { turnstile: typeof fakeApi }).turnstile = fakeApi;

    await expect(loadTurnstile(doc)).resolves.toBe(fakeApi);
    expect(scripts).toHaveLength(0);
  });

  it('should not time out once the script has loaded', async () => {
    vi.resetModules();
    const fresh = await import('../turnstile');
    vi.useFakeTimers();
    const { doc, scripts } = fakeDocument();

    const loading = fresh.loadTurnstile(doc);
    (window as unknown as { turnstile: typeof fakeApi }).turnstile = fakeApi;
    scripts[0].onload?.();
    vi.advanceTimersByTime(TURNSTILE_LOAD_TIMEOUT_MS * 2);

    await expect(loading).resolves.toBe(fakeApi);
  });
});
