// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LookPicker } from '../LookPicker';

import type { Look } from '@/utils/look';

const LOOK_NAMES: Record<Look, RegExp> = {
  glass: /Liquid glass/,
  expressive: /Expressive/,
  warm: /Warm and calm/,
};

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

  it('should put only the chosen look in the Tab order', () => {
    const { rerender } = render(<LookPicker value="expressive" onChange={vi.fn()} />);

    expect(screen.getAllByRole('radio').map((radio) => radio.tabIndex)).toEqual([-1, 0, -1]);

    rerender(<LookPicker value="warm" onChange={vi.fn()} />);

    expect(screen.getAllByRole('radio').map((radio) => radio.tabIndex)).toEqual([-1, -1, 0]);
  });

  it.each([
    { key: 'ArrowRight', from: 'glass', to: 'expressive' },
    { key: 'ArrowDown', from: 'glass', to: 'expressive' },
    { key: 'ArrowLeft', from: 'warm', to: 'expressive' },
    { key: 'ArrowUp', from: 'warm', to: 'expressive' },
    { key: 'ArrowRight', from: 'warm', to: 'glass' },
    { key: 'ArrowDown', from: 'warm', to: 'glass' },
    { key: 'ArrowLeft', from: 'glass', to: 'warm' },
    { key: 'ArrowUp', from: 'glass', to: 'warm' },
  ] as const)('should focus and choose $to when $key is pressed on $from', ({ key, from, to }) => {
    const onChange = vi.fn();
    render(<LookPicker value={from} onChange={onChange} />);
    const origin = screen.getByRole('radio', { name: LOOK_NAMES[from] });
    origin.focus();

    const wasNotPrevented = fireEvent.keyDown(origin, { key });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(to);
    expect(screen.getByRole('radio', { name: LOOK_NAMES[to] })).toHaveFocus();
    expect(wasNotPrevented).toBe(false);
  });

  it.each(['Tab', 'Enter', ' ', 'Home', 'a'])('should leave the %j key to the browser', (key) => {
    const onChange = vi.fn();
    render(<LookPicker value="glass" onChange={onChange} />);
    const origin = screen.getByRole('radio', { name: LOOK_NAMES.glass });
    origin.focus();

    const wasNotPrevented = fireEvent.keyDown(origin, { key });

    expect(wasNotPrevented).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(origin).toHaveFocus();
  });

  it.each(['ctrlKey', 'altKey', 'metaKey', 'shiftKey'])('should ignore an arrow key held with %s', (modifier) => {
    const onChange = vi.fn();
    render(<LookPicker value="expressive" onChange={onChange} />);
    const origin = screen.getByRole('radio', { name: LOOK_NAMES.expressive });
    origin.focus();

    const wasNotPrevented = fireEvent.keyDown(origin, { key: 'ArrowLeft', [modifier]: true });

    expect(wasNotPrevented).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(origin).toHaveFocus();
  });
});
