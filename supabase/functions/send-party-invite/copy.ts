// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { InviteRole } from './link.ts';

export interface InviteCopyInput {
  role: InviteRole;
  address: string;
  agencyName: string | null;
  acceptedAmount: number | null;
}

export interface InviteCopy {
  subject: string;
  before: string[];
  button: string;
  after: string[];
}

const AGENT = 'Your estate agent';
const SENDER = 'noreply@propxchain.com';

export function senderFrom(agencyName: string | null): string {
  const name = (agencyName ?? '').replace(/[^\p{L}\p{N} &'.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return name ? `"${name} via PropXchain" <${SENDER}>` : `PropXchain <${SENDER}>`;
}

export interface OfferInForce {
  amount: number;
  buyerEmail: string | null;
}

export function amountForRecipient(offer: OfferInForce | null, recipientEmail: string): number | null {
  if (!offer?.buyerEmail || !Number.isFinite(offer.amount) || offer.amount <= 0) return null;
  return offer.buyerEmail.trim().toLowerCase() === recipientEmail.trim().toLowerCase() ? offer.amount : null;
}

export function inviteCopy({ role, address, agencyName, acceptedAmount }: InviteCopyInput): InviteCopy {
  const agent = agencyName?.trim() || AGENT;
  if (role === 'seller') {
    return {
      subject: `${AGENT} has invited you to your property sale on PropXchain`,
      before: [`${AGENT} has invited you to your property sale on PropXchain for ${address}.`],
      button: 'Open my sale',
      after: [],
    };
  }
  const after = ['Joining doesn\'t commit you to buy. Nothing is legally binding until contracts are exchanged.'];
  if (acceptedAmount === null) {
    return {
      subject: `${agent} has invited you to join a sale on PropXchain`,
      before: [`${agent} has invited you to join the sale of ${address} on PropXchain as the buyer.`],
      button: 'Join the sale',
      after,
    };
  }
  return {
    subject: `Your offer on ${address} has been accepted`,
    before: [
      `Good news: your offer of £${acceptedAmount.toLocaleString('en-GB')} for ${address} has been accepted, subject to contract.`,
      'Join the sale on PropXchain to get things moving. The sale is marked as agreed once you join.',
    ],
    button: 'Join the sale',
    after,
  };
}
