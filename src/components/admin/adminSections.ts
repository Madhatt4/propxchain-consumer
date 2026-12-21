// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { SectionTab } from '@/components/navigation/SectionTabs';
import type { DashboardTab } from '@/types/adminDashboard.types';

export const DEFAULT_ADMIN_TAB: DashboardTab = 'overview';

export const TAB_LABELS: Record<DashboardTab, string> = {
  overview: 'Overview',
  transactions: 'Transactions',
  properties: 'Properties',
  documents: 'Documents',
  'land-registry': 'Land Registry',
  budget: 'Budget',
  conveyancers: 'Conveyancers',
  users: 'Users',
  messages: 'Messages',
  emails: 'Emails',
  canisters: 'Canisters',
};

export function isAdminTab(value: string): value is DashboardTab {
  return Object.prototype.hasOwnProperty.call(TAB_LABELS, value);
}

function tabSection(tab: DashboardTab, group?: string, badge?: number): SectionTab {
  const isDefault = tab === DEFAULT_ADMIN_TAB;
  return { label: TAB_LABELS[tab], to: isDefault ? '/admin' : `/admin/${tab}`, end: isDefault, group, badge };
}

interface AdminSectionCounts {
  openTickets: number;
  unprocessedEmails: number;
}

export function adminSections({ openTickets, unprocessedEmails }: AdminSectionCounts): SectionTab[] {
  return [
    tabSection('overview'),
    tabSection('transactions', 'Operations'),
    tabSection('properties', 'Operations'),
    tabSection('documents', 'Operations'),
    tabSection('land-registry', 'Operations'),
    tabSection('budget', 'Operations'),
    tabSection('conveyancers', 'Operations'),
    { label: 'Agency websites', to: '/admin/agency-websites', group: 'Operations' },
    { label: 'Reset a buyer', to: '/admin/buyer-reset', group: 'Operations' },
    tabSection('users', 'People & Comms'),
    tabSection('messages', 'People & Comms'),
    tabSection('emails', 'People & Comms', unprocessedEmails),
    { label: 'Support desk', to: '/admin/support', group: 'People & Comms', badge: openTickets },
    tabSection('canisters', 'Platform'),
    { label: 'Portfolio audit', to: '/admin/audit', group: 'Platform' },
    { label: 'Reservation sagas', to: '/admin/sagas', group: 'Platform' },
  ];
}
