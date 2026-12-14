// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { NextStepRecommendation, NextStepUrgency } from '@/services/next-step.service';

export type MoveHome = 'sale' | 'purchase';

export const MOVE_HOMES: readonly MoveHome[] = ['sale', 'purchase'];
export const MOVE_HOME_LABEL: Record<MoveHome, string> = { sale: 'Your sale', purchase: 'Your purchase' };

export type HomeSteps = Record<MoveHome, NextStepRecommendation | null>;

export interface MoveBriefLine {
  home: MoveHome;
  text: string;
}

export interface MoveTask {
  key: string;
  home: MoveHome;
  label: string;
  why: string;
  urgency: NextStepUrgency;
}

export interface MoveBrief {
  lines: MoveBriefLine[];
  tasks: MoveTask[];
  isEverySideChecked: boolean;
}

const NOTHING_BLOCKING = 'none';
const URGENCY_RANK: Record<NextStepUrgency, number> = { blocking: 0, soon: 1, later: 2 };

const endSentence = (text: string): string => {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
};

function lineFor(step: NextStepRecommendation | null): string {
  if (!step) return 'We could not check this side just now.';
  if (step.blocker === NOTHING_BLOCKING) return 'Nothing is holding this side up.';
  return [step.blockerLabel, step.why].filter((part) => part.trim() !== '').map(endSentence).join(' ');
}

function tasksFor(home: MoveHome, step: NextStepRecommendation | null): MoveTask[] {
  if (!step || step.blocker === NOTHING_BLOCKING) return [];
  return step.options.map((option) => ({
    key: `${home}:${option.action}`,
    home,
    label: option.displayLabel,
    why: option.whyThis,
    urgency: step.urgency,
  }));
}

export function moveBriefOf(steps: HomeSteps): MoveBrief {
  const lines = MOVE_HOMES.map((home) => ({ home, text: lineFor(steps[home]) }));
  const tasks = MOVE_HOMES.flatMap((home) => tasksFor(home, steps[home]));
  tasks.sort((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency]);
  return { lines, tasks, isEverySideChecked: MOVE_HOMES.every((home) => steps[home] !== null) };
}
