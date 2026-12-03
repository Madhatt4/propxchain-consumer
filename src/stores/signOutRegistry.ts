// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { logger } from '@/utils/logger';

type SignOutHandler = () => void | Promise<void>;

interface RegisteredHandler {
  label: string;
  run: SignOutHandler;
}

const handlers = new Map<SignOutHandler, RegisteredHandler>();

export function onSignOut(label: string, run: SignOutHandler): () => void {
  handlers.set(run, { label, run });
  return () => {
    handlers.delete(run);
  };
}

export async function runSignOutHandlers(): Promise<void> {
  const registered = [...handlers.values()];
  const results = await Promise.allSettled(registered.map(({ run }) => Promise.resolve().then(run)));
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      logger.error(`Sign-out: ${registered[index].label} failed`, result.reason);
    }
  });
}
