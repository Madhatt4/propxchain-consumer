// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useEffect, useRef, useState } from 'react';

import { readSnapshot, snapshotKey, writeSnapshot, type MoveSnapshot } from './moveSnapshot';

export function useMoveSnapshot(principalId: string | null, txId: string, current: MoveSnapshot | null): MoveSnapshot | null {
  const key = principalId ? snapshotKey(principalId, txId) : null;
  const [previous] = useState<MoveSnapshot | null>(() => (key ? readSnapshot(key) : null));
  const latest = useRef(current);
  latest.current = current;

  useEffect(() => {
    if (key && current && !previous) writeSnapshot(key, current);
  }, [key, current, previous]);

  useEffect(() => {
    if (!key) return undefined;
    const save = (): void => {
      if (latest.current) writeSnapshot(key, latest.current);
    };
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [key]);

  return previous;
}
