// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it } from 'vitest';

import { linkedPairs, pairKey, suggestedPair, type MoveDeal } from '../moveLinks';

const ME = 'me-principal';
const OTHER = 'other-principal';
const NONE: ReadonlySet<string> = new Set();

const sale = (id: string, extra: Partial<MoveDeal> = {}): MoveDeal => ({
  id, status: 'active', seller: ME, buyer: OTHER, propertyAddress: `${id} sale road`, linkToTransaction: null, ...extra,
});
const purchase = (id: string, extra: Partial<MoveDeal> = {}): MoveDeal => ({
  id, status: 'active', seller: OTHER, buyer: ME, propertyAddress: `${id} purchase lane`, linkToTransaction: null, ...extra,
});

describe('suggestedPair', () => {
  it('should suggest linking an open sale to an open purchase', () => {
    const deals = [sale('tx_1'), purchase('tx_2')];

    expect(suggestedPair(deals, ME, NONE)).toEqual({ sale: deals[0], purchase: deals[1] });
  });

  it('should suggest nothing for someone only selling', () => {
    expect(suggestedPair([sale('tx_1'), sale('tx_3')], ME, NONE)).toBeNull();
  });

  it('should suggest nothing for someone only buying', () => {
    expect(suggestedPair([purchase('tx_2')], ME, NONE)).toBeNull();
  });

  it('should not treat an unsold home with the seller parked in the buyer slot as a purchase', () => {
    expect(suggestedPair([sale('tx_1'), sale('tx_3', { buyer: ME })], ME, NONE)).toBeNull();
  });

  it('should skip a pair the person said is separate and offer the next one', () => {
    const deals = [sale('tx_1'), purchase('tx_2'), purchase('tx_4')];

    expect(suggestedPair(deals, ME, new Set(['tx_1>tx_2']))?.purchase.id).toBe('tx_4');
  });

  it('should not suggest a sale that is already linked', () => {
    expect(suggestedPair([sale('tx_1', { linkToTransaction: 'tx_2' }), purchase('tx_2')], ME, NONE)).toBeNull();
  });

  it('should not suggest a purchase another sale already funds', () => {
    const deals = [sale('tx_1', { linkToTransaction: 'tx_2' }), purchase('tx_2'), sale('tx_3')];

    expect(suggestedPair(deals, ME, NONE)).toBeNull();
  });

  it.each(['blockchain_completed', 'land_registry_registered'])('should leave a %s deal out', (status) => {
    expect(suggestedPair([sale('tx_1', { status }), purchase('tx_2')], ME, NONE)).toBeNull();
    expect(suggestedPair([sale('tx_1'), purchase('tx_2', { status })], ME, NONE)).toBeNull();
  });

  it('should suggest nothing when nobody is signed in', () => {
    expect(suggestedPair([sale('tx_1'), purchase('tx_2')], null, NONE)).toBeNull();
  });
});

describe('linkedPairs', () => {
  it('should pair a sale with the purchase it funds', () => {
    const deals = [sale('tx_1', { linkToTransaction: 'tx_2' }), purchase('tx_2')];

    expect(linkedPairs(deals, ME)).toEqual([{ sale: deals[0], purchase: deals[1] }]);
  });

  it('should leave out a link whose purchase is not on the list', () => {
    expect(linkedPairs([sale('tx_1', { linkToTransaction: 'tx_9' })], ME)).toEqual([]);
  });

  it('should leave out a linked sale the viewer is not selling', () => {
    const deals = [sale('tx_1', { seller: OTHER, linkToTransaction: 'tx_2' }), purchase('tx_2')];

    expect(linkedPairs(deals, ME)).toEqual([]);
  });

  it('should match a numeric deal id to the link text', () => {
    const deals = [sale('tx_1', { linkToTransaction: '2' }), purchase('2', { id: 2 })];

    expect(linkedPairs(deals, ME)).toHaveLength(1);
  });
});

describe('pairKey', () => {
  it('should name the sale first', () => {
    expect(pairKey({ sale: sale('tx_1'), purchase: purchase('tx_2') })).toBe('tx_1>tx_2');
  });
});
