// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect } from 'vitest';
import { homeAddressKey } from '../homeAddress';

describe('homeAddressKey', () => {
  const key = homeAddressKey({ address: '1 High Street, Sandy', postcode: 'SG19 1AA' });

  it('should ignore spacing, commas and capitals', () => {
    expect(homeAddressKey({ address: ' 1 high  street Sandy ', postcode: 'sg19 1aa ' })).toBe(key);
  });
  it('should change with the house number or the postcode', () => {
    expect(homeAddressKey({ address: '3 High Street, Sandy', postcode: 'SG19 1AA' })).not.toBe(key);
    expect(homeAddressKey({ address: '1 High Street, Sandy', postcode: 'SG19 2BB' })).not.toBe(key);
  });
  it('should cope with a listing that has no address yet', () => {
    expect(homeAddressKey(null)).toBe('|');
  });
});
