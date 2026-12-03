// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockLoggerError } = vi.hoisted(() => ({ mockLoggerError: vi.fn() }));

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: mockLoggerError, debug: vi.fn() },
}));

import { onSignOut, runSignOutHandlers } from '../signOutRegistry';

const unsubscribers: Array<() => void> = [];

function register(label: string, handler: () => void | Promise<void>): void {
  unsubscribers.push(onSignOut(label, handler));
}

afterEach(() => {
  unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe());
  mockLoggerError.mockReset();
});

describe('signOutRegistry', () => {
  it('should run every registered handler on sign-out', async () => {
    const first = vi.fn();
    const second = vi.fn().mockResolvedValue(undefined);
    register('first', first);
    register('second', second);

    await runSignOutHandlers();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('should run a handler once even when it is registered twice', async () => {
    const handler = vi.fn();
    register('twice', handler);
    register('twice', handler);

    await runSignOutHandlers();

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('should keep only the latest handler when the same label registers twice', async () => {
    const stale = vi.fn();
    const latest = vi.fn();
    register('reloaded module', stale);
    register('reloaded module', latest);

    await runSignOutHandlers();

    expect(stale).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
  });

  it('should keep the latest handler when a replaced handler unsubscribes', async () => {
    const stale = vi.fn();
    const latest = vi.fn();
    const unsubscribeStale = onSignOut('reloaded module', stale);
    register('reloaded module', latest);
    unsubscribeStale();

    await runSignOutHandlers();

    expect(latest).toHaveBeenCalledTimes(1);
  });

  it('should keep running the other handlers when one throws or rejects', async () => {
    const throwing = vi.fn(() => {
      throw new Error('sync failure');
    });
    const rejecting = vi.fn().mockRejectedValue(new Error('async failure'));
    const healthy = vi.fn();
    register('throwing', throwing);
    register('rejecting', rejecting);
    register('healthy', healthy);

    await expect(runSignOutHandlers()).resolves.toBeUndefined();

    expect(healthy).toHaveBeenCalledTimes(1);
    expect(mockLoggerError).toHaveBeenCalledTimes(2);
    expect(mockLoggerError).toHaveBeenCalledWith('Sign-out: throwing failed', expect.any(Error));
    expect(mockLoggerError).toHaveBeenCalledWith('Sign-out: rejecting failed', expect.any(Error));
  });

  it('should wait for async handlers to finish before resolving', async () => {
    let isFinished = false;
    register('slow', async () => {
      await Promise.resolve();
      isFinished = true;
    });

    await runSignOutHandlers();

    expect(isFinished).toBe(true);
  });

  it('should not run a handler after it unsubscribes', async () => {
    const handler = vi.fn();
    const unsubscribe = onSignOut('gone', handler);
    unsubscribe();

    await runSignOutHandlers();

    expect(handler).not.toHaveBeenCalled();
  });

  it('should resolve when nothing is registered', async () => {
    await expect(runSignOutHandlers()).resolves.toBeUndefined();
  });
});
