// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it } from 'vitest';

import { describeEventDetails } from '@/services/transactionAudit';
import { buyersReleasedSentence, clearedProgressSentence } from '../buyerRelease';

const P = 'rrkah-fqaaa-aaaaa-aaaaq-cai';
const BASE = `buyer=${P};buyer_slot_reset=true;invite_code_replaced=true`;

describe('buyersReleasedSentence', () => {
  it('should say who pulled out and that the buyer was removed', () => {
    expect(buyersReleasedSentence(['buyer_cancelled', '1'])).toBe('The buyer pulled out of the sale and was removed from it');
    expect(buyersReleasedSentence(['seller_withdrew', '1'])).toBe('The seller pulled out of the sale; the buyer was removed from it');
    expect(buyersReleasedSentence(['other', '1'])).toBe('The sale fell through; the buyer was removed from it');
    expect(buyersReleasedSentence(['platform_reset', '1'])).toBe('PropXchain support reset the sale; the buyer was removed from it');
  });

  it('should say so when no buyer had joined the sale yet', () => {
    expect(buyersReleasedSentence(['buyer_cancelled', '0'])).toBe('The buyer pulled out of the sale; no buyer was on it at the time');
    expect(buyersReleasedSentence(['seller_withdrew', '0'])).toBe('The seller pulled out of the sale; no buyer was on it at the time');
    expect(buyersReleasedSentence(['other', '0'])).toBe('The sale fell through; no buyer was on it at the time');
    expect(buyersReleasedSentence(['invalid', '0'])).toBe('The sale was reset; no buyer was on it at the time');
  });

  it('should count joint buyers', () => {
    expect(buyersReleasedSentence(['buyer_cancelled', '2'])).toBe('The 2 buyers pulled out of the sale and were removed from it');
    expect(buyersReleasedSentence(['seller_withdrew', '3'])).toBe('The seller pulled out of the sale; the 3 buyers were removed from it');
  });

  it('should fall back to plain words for a cause or count it does not know', () => {
    expect(buyersReleasedSentence(['invalid', '1'])).toBe('The buyer was removed from the sale');
    expect(buyersReleasedSentence(['buyer_cancelled', 'abc'])).toBe('The buyer pulled out of the sale and was removed from it');
    expect(buyersReleasedSentence(['invalid', '2'])).toBe('The 2 buyers were removed from the sale');
  });
});

describe('clearedProgressSentence', () => {
  it('should list the cleared steps in words, in the order the ledger holds them', () => {
    expect(clearedProgressSentence(`${BASE};cleared=3;cleared_1=mos_sent;cleared_2=searches_ordered;cleared_3=buyer_conveyancer_instructed`))
      .toBe("Buyer's progress cleared: memorandum of sale sent, searches ordered, buyer's conveyancer instructed");
  });

  it('should put a step it has no words for into plain words', () => {
    expect(clearedProgressSentence(`${BASE};cleared=1;cleared_1=new_buyer_step`)).toBe("Buyer's progress cleared: new buyer step");
  });

  it.each([
    ['nothing was cleared', `${BASE};cleared=0`],
    ['there is no metadata', null],
    ['there is no count', BASE],
    ['a step was refused by the ledger', `${BASE};cleared=1;cleared_1=invalid`],
  ])('should say nothing when %s', (_label, metadata) => {
    expect(clearedProgressSentence(metadata)).toBeNull();
  });

  it('should ignore a count far beyond what the ledger accepts', () => {
    expect(clearedProgressSentence(`${BASE};cleared=5000;cleared_1=mos_sent`)).toBe("Buyer's progress cleared: memorandum of sale sent");
  });
});

describe('describeEventDetails, buyers released', () => {
  it('should read as one sentence with the cleared progress after it', () => {
    expect(describeEventDetails('buyer_revoked', 'buyers_released|buyer_cancelled|2', `${BASE};cleared=1;cleared_1=mos_sent`))
      .toBe("The 2 buyers pulled out of the sale and were removed from it. Buyer's progress cleared: memorandum of sale sent");
  });

  it('should read without a second sentence when nothing was cleared', () => {
    expect(describeEventDetails('buyer_revoked', 'buyers_released|platform_reset|1', `${BASE};cleared=0`))
      .toBe('PropXchain support reset the sale; the buyer was removed from it');
    expect(describeEventDetails('buyer_revoked', 'buyers_released|other|1')).toBe('The sale fell through; the buyer was removed from it');
  });

  it('should leave every other event alone', () => {
    expect(describeEventDetails('buyer_revoked', 'buyer_removed', `${BASE};cleared=1;cleared_1=mos_sent`)).toBe('Buyer removed from the deal');
  });
});
