// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ErasureBlocker, ErasureError, ErasureHit } from '@/services/userErasure.service';

const BLOCKER_TEXT: Record<string, string> = {
  self: 'This is your own account.',
  admin: 'They are an admin. Remove their admin role first.',
  protected: 'This account is on your protected list.',
  in_deal: 'They are part of a deal, so the other people in it would lose records.',
  aml_record: 'They have an anti-money-laundering check on record, which may have to be kept by law.',
  only_member: 'They are the only member of an organisation, so nobody could open it afterwards.',
  unhandled: 'Their details are somewhere this tool has no rule for yet. Nothing is deleted until it has one.',
};

const TABLE_LABEL: Record<string, string> = {
  email_registrations: 'Email sign-up',
  user_principals: 'Link between sign-in and blockchain identity',
  support_tickets: 'Support tickets and replies',
  wallet_documents: 'Wallet documents',
  transaction_wallet_items: 'Wallet documents',
  wallet_proof_links: 'Wallet proof links',
  transaction_facts: 'Answers about their move',
  buyer_pack_declarations: 'Buyer pack answers',
  form_checks: 'Form checks',
  hmlr_scans: 'Document scans',
  search_scans: 'Document scans',
  survey_scans: 'Document scans',
  hmlr_pulls: 'Land Registry lookups',
  notification_recipients: 'Notifications',
  notification_events: 'Notifications',
  device_push_tokens: 'Phone notifications',
  organisation_memberships: 'Organisation and team memberships',
  estate_agent_team_members: 'Organisation and team memberships',
  conveyancer_team_members: 'Organisation and team memberships',
  party_invites: 'Invites',
  agent_invites: 'Invites',
  agent_grants: 'AI agent access',
  agent_claim_tokens: 'AI agent access',
  pack_share_links: 'Shared links',
  share_tokens: 'Shared links',
  waitlist: 'Waiting list entry',
  survey_referrals: 'Survey requests',
  conveyancer_quotes: 'Conveyancer quote requests',
};

const KEEP_TEXT: Record<string, string> = {
  keep_payment: 'Payment records, including their name and email, for your tax records',
  keep_order: 'Search orders, with an anonymous ID only',
  keep_register: 'Their entry on a public register or conveyancer panel',
  keep_agency: "An estate agent's own records about them, which belong to the agency",
};

const DELETES = new Set(['delete', 'delete_last', 'array_remove']);

export const blockerText = (blocker: ErasureBlocker): string => BLOCKER_TEXT[blocker.code] ?? `Not allowed (${blocker.code}).`;

export function deletedLines(hits: readonly ErasureHit[], files: number): string[] {
  const rows = new Map<string, Map<string, number>>();
  for (const hit of hits.filter((h) => DELETES.has(h.rule))) {
    const label = TABLE_LABEL[hit.table] ?? `Other records (${hit.table.replace(/_/g, ' ')})`;
    const tables = rows.get(label) ?? new Map<string, number>();
    tables.set(hit.table, Math.max(tables.get(hit.table) ?? 0, hit.rows));
    rows.set(label, tables);
  }
  const lines = [...rows].map(([label, tables]) => `${label}: ${[...tables.values()].reduce((sum, n) => sum + n, 0)}`);
  return files > 0 ? [...lines, `Uploaded files: ${files}`] : lines;
}

export function keptLines(hits: readonly ErasureHit[]): string[] {
  const kept = [...new Set(hits.map((hit) => KEEP_TEXT[hit.rule]).filter(Boolean))];
  if (hits.some((hit) => hit.rule === 'clear')) kept.push('Shared records they touched, with their name taken off');
  return [...kept, 'The blockchain audit trail, which uses an anonymous ID', 'Property records, and any contact form messages, already on the blockchain'];
}

export function erasureErrorText(error: ErasureError): string {
  switch (error.code) {
    case 'unauthorized':
    case 'forbidden':
      return 'Sign in with your admin email address to use this.';
    case 'blocked':
      return 'Something changed and they can no longer be deleted. Close this and open it again to see why.';
    case 'confirm_mismatch':
      return 'What you typed does not match.';
    case 'canister_refused':
      return 'The user canister refused the delete. Nothing off chain was touched.';
    case 'deals_unreadable':
    case 'admins_unreadable':
      return 'The blockchain would not show the list of deals or admins, so it is not safe to delete anyone. Nothing was deleted.';
    case 'unreachable':
      return 'The delete service could not be reached.';
    default:
      return error.stage === 'off-chain'
        ? 'It stopped part way. It is safe to press delete again to finish.'
        : 'It could not be completed. Try again.';
  }
}
