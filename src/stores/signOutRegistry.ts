// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { logger } from '@/utils/logger';

type SignOutHandler = () => void | Promise<void>;

const handlers = new Map<string, SignOutHandler>();

export function onSignOut(label: string, run: SignOutHandler): () => void {
  handlers.set(label, run);
  return () => {
    if (handlers.get(label) === run) {
      handlers.delete(label);
    }
  };
}

export async function runSignOutHandlers(): Promise<void> {
  const registered = [...handlers.entries()];
  const results = await Promise.allSettled(registered.map(([, run]) => Promise.resolve().then(run)));
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      logger.error(`Sign-out: ${registered[index][0]} failed`, result.reason);
    }
  });
}
