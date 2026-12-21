// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ toggleTheme: vi.fn(), isDark: false }) }));
vi.mock('@/stores/authStore', () => ({ useAuthStore: { getState: () => ({ logout: vi.fn() }) } }));
vi.mock('@/hooks/useOpenTicketCount', () => ({ useOpenTicketCount: () => 3 }));
vi.mock('@/components/navigation/AppTopBar', () => ({ default: ({ title }: { title: string }) => <header>{title}</header> }));

import AdminPageFrame from '../AdminPageFrame';
import { adminSections, isAdminTab } from '../adminSections';

function renderAt(path: string): HTMLElement {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AdminPageFrame title="Admin dashboard" unprocessedEmails={0}>content</AdminPageFrame>
    </MemoryRouter>,
  );
  return screen.getByRole('navigation', { name: 'Admin menu' });
}

describe('admin side menu', () => {
  it('should link every admin page except the testing panel, which writes real records', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    const routes = [...app.matchAll(/path="(\/admin\/[a-z-]+)"/g)].map((match) => match[1]).filter((route) => route !== '/admin/testing');
    const links = adminSections({ openTickets: 0, unprocessedEmails: 0 }).map((section) => section.to);
    expect(routes.length).toBeGreaterThan(0);
    expect(links).toEqual(expect.arrayContaining(routes));
    expect(links).not.toContain('/admin/testing');
  });

  it('should group the sections and mark only the current one', () => {
    const menu = renderAt('/admin/canisters');
    ['Operations', 'People & Comms', 'Platform'].forEach((group) => expect(within(menu).getByText(group)).toBeInTheDocument());
    expect(within(menu).getByRole('link', { name: 'Canisters' })).toHaveAttribute('aria-current', 'page');
    expect(within(menu).getByRole('link', { name: 'Transactions' })).not.toHaveAttribute('aria-current');
  });

  it('should open Transactions at /admin and show the open ticket count', () => {
    const menu = renderAt('/admin');
    expect(within(menu).getByRole('link', { name: 'Transactions' })).toHaveAttribute('aria-current', 'page');
    expect(within(menu).getByRole('link', { name: /Support desk/ })).toHaveTextContent('3');
    expect(within(menu).getByRole('link', { name: 'Emails' })).toBeInTheDocument();
  });

  it('should reject a tab that does not exist', () => {
    expect(isAdminTab('users')).toBe(true);
    expect(isAdminTab('toString')).toBe(false);
  });
});
