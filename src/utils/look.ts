// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

export type Look = 'glass' | 'expressive' | 'warm';

export interface LookOption {
  id: Look;
  name: string;
  summary: string;
}

export const DEFAULT_LOOK: Look = 'glass';

export const LOOK_OPTIONS: readonly LookOption[] = [
  { id: 'glass', name: 'Liquid glass', summary: 'Deep translucent panels' },
  { id: 'expressive', name: 'Expressive', summary: 'Colourful and rounded' },
  { id: 'warm', name: 'Warm and calm', summary: 'Cream tones and serif headings' },
];

const SETTINGS_KEY = 'settings';

const isLook = (value: unknown): value is Look => LOOK_OPTIONS.some((option) => option.id === value);

function readSettings(): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function getLook(): Look {
  const stored = readSettings().look;
  return isLook(stored) ? stored : DEFAULT_LOOK;
}

export function applyLook(look: Look): void {
  document.documentElement.dataset.look = look;
}

export function saveLook(look: Look): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...readSettings(), look }));
  applyLook(look);
}
