// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { beforeEach, describe, expect, it } from 'vitest';

import { dismissMoveLink, readDismissedMoveLinks } from '../moveLinkDismissals';

describe('moveLinkDismissals', () => {
  beforeEach(() => localStorage.clear());

  it('should start with nothing dismissed', () => {
    expect(readDismissedMoveLinks().size).toBe(0);
  });

  it('should remember a dismissed pair across reads', () => {
    dismissMoveLink('tx_1>tx_2');
    dismissMoveLink('tx_1>tx_4');

    expect([...readDismissedMoveLinks()]).toEqual(['tx_1>tx_2', 'tx_1>tx_4']);
  });

  it('should ignore stored text that is not a list of keys', () => {
    localStorage.setItem('pxc.moveLinkDismissed', '{"oops":true}');
    expect(readDismissedMoveLinks().size).toBe(0);

    localStorage.setItem('pxc.moveLinkDismissed', 'not json');
    expect(readDismissedMoveLinks().size).toBe(0);
  });
});
