// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it } from 'vitest';

import {
  dealPagePath,
  linkedPairs,
  neighbourIdsOf,
  pairAround,
  pairKey,
  saleChoicesFor,
  suggestedPair,
  toMoveDeal,
  type MoveDeal,
} from '../moveLinks';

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

describe('pairAround', () => {
  const deals = [sale('tx_1', { linkToTransaction: 'tx_2' }), purchase('tx_2'), sale('tx_3')];

  it('should find the move from the sale side', () => {
    expect(pairAround(deals, ME, 'tx_1')).toEqual({ sale: deals[0], purchase: deals[1] });
  });

  it('should find the same move from the purchase side', () => {
    expect(pairAround(deals, ME, 'tx_2')).toEqual({ sale: deals[0], purchase: deals[1] });
  });

  it('should find nothing for a deal that is not linked', () => {
    expect(pairAround(deals, ME, 'tx_3')).toBeNull();
  });

  it('should find nothing for someone who is not selling the linked sale', () => {
    expect(pairAround(deals, OTHER, 'tx_2')).toBeNull();
  });
});

describe('saleChoicesFor', () => {
  it('should name the sale already linked to this purchase', () => {
    const deals = [sale('tx_1', { linkToTransaction: 'tx_2' }), purchase('tx_2'), sale('tx_3')];

    expect(saleChoicesFor(deals, ME, 'tx_2').linkedSale?.id).toBe('tx_1');
  });

  it('should offer open sales of mine that fund nothing yet', () => {
    const deals = [sale('tx_1'), purchase('tx_2'), sale('tx_3', { linkToTransaction: 'tx_9' }), sale('tx_4', { status: 'completed' })];

    const choices = saleChoicesFor(deals, ME, 'tx_2');

    expect(choices.linkedSale).toBeNull();
    expect(choices.candidates.map((deal) => deal.id)).toEqual(['tx_1']);
  });

  it('should not offer a sale someone else is selling, or the purchase itself', () => {
    const deals = [sale('tx_1', { seller: OTHER }), purchase('tx_2')];

    expect(saleChoicesFor(deals, ME, 'tx_2')).toEqual({ linkedSale: null, candidates: [] });
  });

  it('should not count a sale linked to a different purchase as this one\'s', () => {
    const deals = [sale('tx_1', { linkToTransaction: 'tx_9' }), purchase('tx_2')];

    expect(saleChoicesFor(deals, ME, 'tx_2').linkedSale).toBeNull();
  });

  it('should offer nothing when nobody is signed in', () => {
    expect(saleChoicesFor([sale('tx_1'), purchase('tx_2')], null, 'tx_2')).toEqual({ linkedSale: null, candidates: [] });
  });
});

describe('dealPagePath', () => {
  it('should point at the deal page', () => {
    expect(dealPagePath(sale('tx_1'))).toBe('/transaction/tx_1/flow');
  });
});

describe('toMoveDeal', () => {
  it('should keep the fields the move rules read', () => {
    const record = {
      id: 'tx_1', status: 'active', propertyAddress: '1 Sale Road', seller: ME, buyer: null,
      sellers: [{ principal: ME, name: 'ignored' }], buyers: [], linkToTransaction: 'tx_2', amount: 1,
    };

    expect(toMoveDeal(record)).toEqual({
      id: 'tx_1', status: 'active', propertyAddress: '1 Sale Road', seller: ME, buyer: null,
      sellers: [{ principal: ME }], buyers: [], linkToTransaction: 'tx_2',
    });
  });

  it('should say Plot once in an address stored as Plot Plot', () => {
    expect(toMoveDeal({ id: 'tx_3', propertyAddress: 'Plot Plot 15A' }).propertyAddress).toBe('Plot 15A');
  });

  it('should read missing or malformed fields as empty', () => {
    const deal = toMoveDeal({ id: 7, seller: '', sellers: 'nope', buyers: [null, { principal: 5 }], linkToTransaction: [] });

    expect(deal).toEqual({
      id: 7, status: undefined, propertyAddress: undefined, seller: null, buyer: null, sellers: [], buyers: [], linkToTransaction: null,
    });
  });
});

describe('neighbourIdsOf', () => {
  it('should list the purchase a sale funds and the sales that fund a purchase, once each', () => {
    expect(neighbourIdsOf({ id: 'tx_2', linkToTransaction: 'tx_5', chainedTransactions: ['tx_1', 'tx_5', 'tx_1'] }))
      .toEqual(['tx_5', 'tx_1']);
  });

  it('should leave out the deal itself and anything that is not an id', () => {
    expect(neighbourIdsOf({ id: 'tx_2', linkToTransaction: null, chainedTransactions: ['tx_2', '', 4] })).toEqual([]);
  });

  it('should give nothing for a deal with no links', () => {
    expect(neighbourIdsOf({ id: 'tx_2' })).toEqual([]);
  });
});
