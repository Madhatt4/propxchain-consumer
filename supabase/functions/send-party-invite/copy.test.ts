// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { amountForRecipient, inviteCopy, senderFrom } from './copy.ts';

const base = { address: '12 High Street', agencyName: 'Smith Homes', acceptedAmount: 250000 };

Deno.test('a buyer whose offer was accepted is told so, with the price', () => {
  const copy = inviteCopy({ ...base, role: 'buyer' });
  assertEquals(copy.subject, 'Your offer on 12 High Street has been accepted');
  assertEquals(copy.before[0], 'Good news: your offer of £250,000 for 12 High Street has been accepted, subject to contract.');
  assertEquals(copy.button, 'Join the sale');
  assert(copy.after[0].includes('doesn\'t commit you to buy'));
});

Deno.test('a buyer with no accepted offer is never told one was accepted', () => {
  const copy = inviteCopy({ ...base, role: 'buyer', acceptedAmount: null });
  assert(![copy.subject, ...copy.before].join(' ').includes('accepted'));
  assert(copy.before[0].startsWith('Smith Homes has invited you'));
});

Deno.test('a seller is still invited to their own sale, with no price', () => {
  const copy = inviteCopy({ ...base, role: 'seller' });
  assertEquals(copy.button, 'Open my sale');
  assert(!copy.before.join(' ').includes('£'));
});

Deno.test('the agency name cannot break the sender header', () => {
  assertEquals(senderFrom('Smith Homes'), '"Smith Homes via PropXchain" <noreply@propxchain.com>');
  assertEquals(senderFrom('Bad" <x@evil.test>\r\nBcc: y'), '"Bad xevil.testBcc y via PropXchain" <noreply@propxchain.com>');
  assertEquals(senderFrom(null), 'PropXchain <noreply@propxchain.com>');
});

Deno.test('the agreed price goes only to the person whose offer it was', () => {
  const offer = { amount: 250000, buyerEmail: 'Sam@Offer.test' };
  assertEquals(amountForRecipient(offer, 'sam@offer.test '), 250000);
  assertEquals(amountForRecipient(offer, 'other@offer.test'), null);
  assertEquals(amountForRecipient({ ...offer, buyerEmail: null }, 'sam@offer.test'), null);
  assertEquals(amountForRecipient({ ...offer, amount: NaN }, 'sam@offer.test'), null);
  assertEquals(amountForRecipient(null, 'sam@offer.test'), null);
});
