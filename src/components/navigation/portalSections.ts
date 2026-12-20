// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

/**
 * The side menu every signed-in user sees. Everyone gets the same common
 * sections; a professional gets their own extras added underneath, so the
 * dashboard, the agent portal and the builder portal all share one menu.
 */

import { CONVEYANCER_WORKSPACE_PATH, type OrganisationType } from '@/router/decideRoute';
import type { SectionTab } from './SectionTabs';

export type PortalKind = 'agent' | 'developer' | 'conveyancer';

const PROFESSIONAL_DEALS_LABEL = 'Transactions';
const CUSTOMER_DEALS_LABEL = 'Dashboard';

const dealsSection = (label: string): SectionTab => ({ label, to: '/dashboard', end: true });

export const COMMON_SECTIONS: readonly SectionTab[] = [
  dealsSection(PROFESSIONAL_DEALS_LABEL),
  { label: 'Analytics', to: '/dashboard/analytics' },
  { label: 'Wallet', to: '/dashboard/my-documents' },
  { label: 'Property logbook', to: '/dashboard/my-logbooks' },
  { label: 'AI agents', to: '/dashboard/bot-agents' },
  { label: 'Messages', to: '/messages' },
];

const EXTRA_SECTIONS: Record<PortalKind, readonly SectionTab[]> = {
  agent: [
    { label: 'Listings', to: '/pro/estate-agent/listings' },
    { label: 'Pipeline', to: '/pro/estate-agent/pipeline' },
  ],
  developer: [{ label: 'Sites', to: '/pro/builder' }],
  conveyancer: [],
};

const KIND_ORDER: readonly PortalKind[] = ['agent', 'developer', 'conveyancer'];

const KIND_FOR_ORGANISATION: Partial<Record<OrganisationType, PortalKind>> = {
  agent: 'agent',
  developer: 'developer',
  solicitor_firm: 'conveyancer',
};

/** The sign-up role stored on the account, before any organisation exists. */
const KIND_FOR_SIGNUP_ROLE: Record<string, PortalKind> = {
  agent: 'agent',
  developer: 'developer',
  solicitor: 'conveyancer',
};

/** Which professional extras this user has, from their organisations and sign-up role. */
export function portalKindsFor(
  organisationTypes: readonly OrganisationType[],
  signupRole?: string,
): PortalKind[] {
  const kinds = new Set<PortalKind>();
  for (const type of organisationTypes) {
    const kind = KIND_FOR_ORGANISATION[type];
    if (kind) kinds.add(kind);
  }
  const fromRole = signupRole ? KIND_FOR_SIGNUP_ROLE[signupRole] : undefined;
  if (fromRole) kinds.add(fromRole);
  return KIND_ORDER.filter((kind) => kinds.has(kind));
}

export const CONVEYANCER_SECTIONS: readonly SectionTab[] = [
  { label: 'Dashboard', to: CONVEYANCER_WORKSPACE_PATH, end: true },
  { label: 'Matters', to: `${CONVEYANCER_WORKSPACE_PATH}/matters` },
  { label: 'Clients', to: `${CONVEYANCER_WORKSPACE_PATH}/clients` },
  { label: 'Diary', to: `${CONVEYANCER_WORKSPACE_PATH}/diary` },
  { label: 'Quotes', to: `${CONVEYANCER_WORKSPACE_PATH}/quotes` },
  { label: 'Invites', to: `${CONVEYANCER_WORKSPACE_PATH}/invites` },
  { label: 'Team', to: `${CONVEYANCER_WORKSPACE_PATH}/team` },
];

export function sectionsFor(kinds: readonly PortalKind[]): SectionTab[] {
  if (kinds.includes('conveyancer')) return [...CONVEYANCER_SECTIONS];
  const [, ...otherCommonSections] = COMMON_SECTIONS;
  const isCustomer = kinds.length === 0;
  const ordered = KIND_ORDER.filter((k) => kinds.includes(k));
  return [
    dealsSection(isCustomer ? CUSTOMER_DEALS_LABEL : PROFESSIONAL_DEALS_LABEL),
    ...otherCommonSections,
    ...ordered.flatMap((k) => EXTRA_SECTIONS[k]),
  ];
}
