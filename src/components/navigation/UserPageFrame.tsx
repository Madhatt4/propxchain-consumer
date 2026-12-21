// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ComponentProps, ReactNode } from 'react';
import { CONVEYANCER_WORKSPACE_PATH } from '@/router/decideRoute';
import AppTopBar from './AppTopBar';
import PortalShell from './PortalShell';
import { sectionsFor } from './portalSections';
import { usePortalKinds } from './usePortalSections';

type TopBarProps = Omit<ComponentProps<typeof AppTopBar>, 'hasSideMenu'>;

interface UserPageFrameProps extends TopBarProps {
  className: string;
  children: ReactNode;
}

export default function UserPageFrame({ className, children, ...topBar }: UserPageFrameProps): JSX.Element {
  const kinds = usePortalKinds();
  const sections = sectionsFor(kinds);
  const isConveyancer = kinds.includes('conveyancer');
  const homeBack = isConveyancer && topBar.backTo === '/dashboard' ? { backTo: CONVEYANCER_WORKSPACE_PATH } : {};
  return (
    <PortalShell
      sections={sections}
      portalName={isConveyancer ? 'Conveyancer portal' : 'Dashboard'}
      topBar={{ ...topBar, ...homeBack }}
    >
      <div className={className}>{children}</div>
    </PortalShell>
  );
}
