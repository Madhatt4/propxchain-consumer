// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

const STORAGE_KEY = 'pxc.moveLinkDismissed';

export function readDismissedMoveLinks(): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter((key): key is string => typeof key === 'string') : []);
  } catch {
    return new Set();
  }
}

export function dismissMoveLink(key: string): Set<string> {
  const dismissed = readDismissedMoveLinks().add(key);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...dismissed]));
  } catch {
    return dismissed;
  }
  return dismissed;
}
