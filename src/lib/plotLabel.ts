// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

const ALREADY_SAYS_PLOT = /^plot\b/i;

const REPEATED_PLOT = /^\s*(?:plot\s+)+(?=plot\b)/i;

export function tidyPlotName(name: string): string {
  return name.replace(REPEATED_PLOT, '');
}

export function plotLabel(plotNumber: string | number): string {
  const name = String(plotNumber).trim();
  return ALREADY_SAYS_PLOT.test(name) ? name : `Plot ${name}`;
}
