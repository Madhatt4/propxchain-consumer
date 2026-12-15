// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2025 PropXchain Ltd

/**
 * Post-login routing decision.
 *
 * Pure function: no side effects, no I/O. A consumer or developer who is
 * signed in and verified lands on the shared dashboard (in the phone app, its
 * home screen at /app). An estate agent lands in the estate agent portal at
 * /pro/estate-agent, and a conveyancer in the conveyancer workspace at
 * /pro/conveyancer: their work is listings and matters, not their own deals.
 * The shared dashboard stays one menu item away.
 */

import type { PortalKind } from '@/components/navigation/portalSections';

export const CONVEYANCER_WORKSPACE_PATH = '/pro/conveyancer';
export const ESTATE_AGENT_PORTAL_PATH = '/pro/estate-agent';
export const VERIFY_EMAIL_PATH = '/verify';

export type OrganisationType =
  | 'consumer'
  | 'developer'
  | 'agent'
  | 'solicitor_firm';

export interface OrganisationMembership {
  organisationId: string;
  organisationType: OrganisationType;
  role: string;
}

export interface DecideRouteUser {
  id: string;
}

export interface DecideRouteArgs {
  user: DecideRouteUser | null;
  emailVerified: boolean;
  hasRole: boolean;
  /** True inside the iOS or Android app, whose signed-in home is the phone screen. */
  native?: boolean;
  /** The professional portals this user has (usePortalKinds); empty for a consumer. */
  portalKinds?: readonly PortalKind[];
}

export interface RouteDecision {
  path: string;
  reason: string;
}

export function decideRoute(args: DecideRouteArgs): RouteDecision {
  const { user, emailVerified, hasRole, native = false, portalKinds = [] } = args;

  if (!user) {
    return { path: '/login', reason: 'no authenticated user' };
  }

  if (!emailVerified) {
    return { path: VERIFY_EMAIL_PATH, reason: 'email not verified' };
  }

  if (!hasRole && portalKinds.length === 0) {
    return { path: '/profile-setup', reason: 'no role and no firm yet' };
  }

  if (native) {
    return { path: '/app', reason: 'signed in: phone app home' };
  }

  if (portalKinds.includes('agent')) {
    return { path: ESTATE_AGENT_PORTAL_PATH, reason: 'signed in: estate agent portal' };
  }

  if (portalKinds.includes('conveyancer')) {
    return { path: CONVEYANCER_WORKSPACE_PATH, reason: 'signed in: conveyancer workspace' };
  }

  return { path: '/dashboard', reason: 'signed in: shared dashboard' };
}
