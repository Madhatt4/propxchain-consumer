// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { PortalKind } from '@/components/navigation/portalSections';

const MEMBERS_ONLY: ReadonlyArray<readonly [string, PortalKind]> = [
  ['/pro/estate-agent', 'agent'],
  ['/pro/builder', 'developer'],
];

export function membersOnlyPortal(path: string | undefined): PortalKind | null {
  const match = MEMBERS_ONLY.find(([base]) => path === base || path?.startsWith(`${base}/`));
  if (!match || path?.startsWith(`${match[0]}/join/`)) return null;
  return match[1];
}
