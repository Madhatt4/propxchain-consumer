// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LookPicker } from '../LookPicker';

describe('LookPicker', () => {
  it('should offer the three looks by name', () => {
    render(<LookPicker value="glass" onChange={vi.fn()} />);

    expect(screen.getAllByRole('radio').map((radio) => radio.textContent)).toEqual([
      expect.stringContaining('Liquid glass'),
      expect.stringContaining('Expressive'),
      expect.stringContaining('Warm and calm'),
    ]);
  });

  it('should mark only the current look as chosen', () => {
    render(<LookPicker value="expressive" onChange={vi.fn()} />);

    expect(screen.getByRole('radio', { name: /Expressive/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: /Liquid glass/ })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('radio', { name: /Warm and calm/ })).toHaveAttribute('aria-checked', 'false');
  });

  it('should report the look the person picks', () => {
    const onChange = vi.fn();
    render(<LookPicker value="glass" onChange={onChange} />);

    fireEvent.click(screen.getByRole('radio', { name: /Warm and calm/ }));

    expect(onChange).toHaveBeenCalledWith('warm');
  });
});
