// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React from 'react';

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

export function LookPicker({ value, onChange }: LookPickerProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      <Label id="look-picker-label">Look</Label>
      <div role="radiogroup" aria-labelledby="look-picker-label" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {LOOK_OPTIONS.map((option) => {
          const isChosen = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isChosen}
              onClick={() => onChange(option.id)}
              className={cn(
                'min-h-11 rounded-lg border-2 p-3 text-left transition-all',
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
