// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactNode } from 'react';
import PortalShell from '@/components/navigation/PortalShell';
import { useOpenTicketCount } from '@/hooks/useOpenTicketCount';
import { adminSections } from './adminSections';

interface AdminPageFrameProps {
  title: string;
  unprocessedEmails?: number;
  children: ReactNode;
}

export default function AdminPageFrame({ title, unprocessedEmails = 0, children }: AdminPageFrameProps): JSX.Element {
  const openTickets = useOpenTicketCount(true);
  return (
    <PortalShell
      sections={adminSections({ openTickets, unprocessedEmails })}
      portalName="Admin"
      topBar={{ title, backTo: '/dashboard', backLabel: 'Back to dashboard', isAdmin: true }}
    >
      <div className="pt-6 md:pt-0">{children}</div>
    </PortalShell>
  );
}
