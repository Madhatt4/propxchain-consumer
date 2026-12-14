// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React, { useRef } from 'react';

import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { LOOK_OPTIONS } from '@/utils/look';

import type { Look } from '@/utils/look';

interface LookPickerProps {
  value: Look;
  onChange: (look: Look) => void;
}

const SWATCHES: Record<Look, string> = {
  glass: 'linear-gradient(135deg, #0f766e, #06262a 55%, #3b5ba9)',
  expressive: 'linear-gradient(135deg, #9be8d8, #ffd9a8 55%, #c7d7ff)',
  warm: 'linear-gradient(135deg, #f4efe6, #e9d8c3 55%, #cfe1d6)',
};

const ARROW_STEPS: Partial<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

function getArrowTarget(event: React.KeyboardEvent, index: number): number | null {
  const step = ARROW_STEPS[event.key];
  const hasModifier = event.ctrlKey || event.altKey || event.metaKey || event.shiftKey;
  if (step === undefined || hasModifier) return null;
  return (index + step + LOOK_OPTIONS.length) % LOOK_OPTIONS.length;
}

export function LookPicker({ value, onChange }: LookPickerProps): React.JSX.Element {
  const radios = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number): void => {
    const target = getArrowTarget(event, index);
    if (target === null) return;

    event.preventDefault();
    radios.current[target]?.focus();
    onChange(LOOK_OPTIONS[target].id);
  };

  return (
    <div className="space-y-3">
      <Label id="look-picker-label">Look</Label>
      <div role="radiogroup" aria-labelledby="look-picker-label" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {LOOK_OPTIONS.map((option, index) => {
          const isChosen = option.id === value;
          return (
            <button
              key={option.id}
              ref={(node) => {
                radios.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={isChosen}
              tabIndex={isChosen ? 0 : -1}
              onClick={() => onChange(option.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                'min-h-11 rounded-lg border-2 p-3 text-left ring-offset-background transition-all',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                isChosen ? 'border-primary ring-2 ring-primary/20' : 'border-border hover:border-primary/50',
              )}
            >
              <span
                aria-hidden="true"
                className="mb-2 block h-12 rounded-md border border-border"
                style={{ background: SWATCHES[option.id] }}
              />
              <span className="block font-medium">{option.name}</span>
              <span className="block text-xs text-muted-foreground">{option.summary}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
