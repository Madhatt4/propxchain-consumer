// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it } from 'vitest';

import { myMovesSummary } from '../myMovesSummary';

describe('myMovesSummary', () => {
  it('should say nothing when there are no moves', () => {
    expect(myMovesSummary(0, 0)).toBe('');
  });

  it('should describe a single sale in the singular', () => {
    expect(myMovesSummary(1, 0)).toBe('You are selling 1 home. Each one has its own page.');
  });

  it('should describe purchases alone', () => {
    expect(myMovesSummary(0, 2)).toBe('You are buying 2 homes. Each one has its own page.');
  });

  it('should join selling and buying in one sentence', () => {
    expect(myMovesSummary(3, 1)).toBe('You are selling 3 homes and buying 1 home. Each one has its own page.');
  });
});
