// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ComponentProps, ReactNode } from 'react';
import { CONVEYANCER_WORKSPACE_PATH } from '@/router/decideRoute';
import AppTopBar from './AppTopBar';
import PortalShell from './PortalShell';
import { CONVEYANCER_SECTIONS } from './portalSections';
import { usePortalKinds } from './usePortalSections';

type TopBarProps = Omit<ComponentProps<typeof AppTopBar>, 'menuItems'>;

interface UserPageFrameProps extends TopBarProps {
  className: string;
  children: ReactNode;
}

export default function UserPageFrame({ className, children, ...topBar }: UserPageFrameProps): JSX.Element {
  const kinds = usePortalKinds();
  if (kinds.includes('conveyancer')) {
    const homeBack = topBar.backTo === '/dashboard' ? { backTo: CONVEYANCER_WORKSPACE_PATH } : {};
    return (
      <PortalShell sections={[...CONVEYANCER_SECTIONS]} portalName="Conveyancer portal" topBar={{ ...topBar, ...homeBack }}>
        <div className={className}>{children}</div>
      </PortalShell>
    );
  }
  return (
    <div className={className}>
      <AppTopBar {...topBar} />
      {children}
    </div>
  );
}
