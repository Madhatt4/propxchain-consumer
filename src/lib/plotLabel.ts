// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

const ALREADY_SAYS_PLOT = /^plot\b/i;

export function plotLabel(plotNumber: string | number): string {
  const name = String(plotNumber).trim();
  return ALREADY_SAYS_PLOT.test(name) ? name : `Plot ${name}`;
}
