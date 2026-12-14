// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it } from 'vitest';

import { plotLabel, tidyPlotName } from '../plotLabel';

describe('tidyPlotName', () => {
  it.each([
    ['Plot Plot 15A', 'Plot 15A'],
    ['plot PLOT plot 7', 'plot 7'],
    ['  Plot Plot 15A, Mill Lane', 'Plot 15A, Mill Lane'],
  ])('should say Plot once for %s', (stored, shown) => {
    expect(tidyPlotName(stored)).toBe(shown);
  });

  it.each(['Plot 15A', '4 Green Lane', 'Plot Plotter Row 2', ''])('should leave %s as it is', (stored) => {
    expect(tidyPlotName(stored)).toBe(stored);
  });
});

describe('plotLabel', () => {
  it('should put Plot in front of a bare plot number', () => {
    expect(plotLabel('15A')).toBe('Plot 15A');
    expect(plotLabel(7)).toBe('Plot 7');
  });

  it.each(['Plot 15A', 'plot 15A', '  PLOT 15A '])('should not say Plot twice for %s', (stored) => {
    expect(plotLabel(stored).toLowerCase()).toBe('plot 15a');
  });

  it('should still prefix a name that only starts with the same letters', () => {
    expect(plotLabel('Plotter Row 2')).toBe('Plot Plotter Row 2');
  });
});
