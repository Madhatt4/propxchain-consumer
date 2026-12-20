// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { OWNER_LABELS, STAGE_LABELS, ownerSide, type DealStage, type DealStall } from '@/services/stall.service';

import type { DealSide } from '@/lib/dealAccess';

export interface SnapshotStall {
  key: string;
  owner: DealStall['owner'];
  label: string;
}

export interface MoveSnapshot {
  at: number;
  stage: string | null;
  stalls: SnapshotStall[];
}

const MAX_CHANGES = 5;

const hasKey = (record: object, key: string): boolean => Object.prototype.hasOwnProperty.call(record, key);

export const snapshotKey = (principalId: string, txId: string): string => `route_snapshot_${principalId}_${txId}`;

export function snapshotOf(stalls: readonly DealStall[], stage: DealStage | null, now: number): MoveSnapshot {
  return {
    at: now,
    stage: stage?.stage ?? null,
    stalls: stalls.map((stall) => ({ key: `${stall.signal}|${stall.owner}`, owner: stall.owner, label: stall.label })),
  };
}

const stageName = (stage: string): string => (hasKey(STAGE_LABELS, stage) ? STAGE_LABELS[stage] : stage);

const whoWaits = (owner: DealStall['owner'], side: DealSide): string => {
  if (owner === 'none') return 'Waiting';
  return ownerSide(owner) === side ? 'Waiting on you' : `Waiting on ${OWNER_LABELS[owner]}`;
};

export function changesSince(previous: MoveSnapshot, current: MoveSnapshot, side: DealSide): string[] {
  const changes: string[] = [];
  if (previous.stage && current.stage && previous.stage !== current.stage) {
    changes.push(`The deal moved to ${stageName(current.stage)}`);
  }
  const before = new Set(previous.stalls.map((stall) => stall.key));
  const now = new Set(current.stalls.map((stall) => stall.key));
  for (const stall of current.stalls) {
    if (!before.has(stall.key)) changes.push(`New: ${whoWaits(stall.owner, side)}: ${stall.label}`);
  }
  for (const stall of previous.stalls) {
    if (!now.has(stall.key)) changes.push(`Cleared: ${stall.label}`);
  }
  return changes.slice(0, MAX_CHANGES);
}

const isSnapshotStall = (value: unknown): value is SnapshotStall => {
  if (typeof value !== 'object' || value === null) return false;
  const stall = value as Partial<SnapshotStall>;
  return typeof stall.key === 'string' && typeof stall.label === 'string' && typeof stall.owner === 'string' && hasKey(OWNER_LABELS, stall.owner);
};

const isSnapshot = (value: unknown): value is MoveSnapshot => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<MoveSnapshot>;
  return (
    typeof candidate.at === 'number' &&
    Number.isFinite(candidate.at) &&
    (candidate.stage === null || typeof candidate.stage === 'string') &&
    Array.isArray(candidate.stalls) &&
    candidate.stalls.every(isSnapshotStall)
  );
};

export function readSnapshot(key: string): MoveSnapshot | null {
  try {
    const raw = localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeSnapshot(key: string, snapshot: MoveSnapshot): void {
  try {
    localStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    return;
  }
}
