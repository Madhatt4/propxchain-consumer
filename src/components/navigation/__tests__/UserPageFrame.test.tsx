// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PortalKind } from '../portalSections';

const kinds = vi.hoisted(() => ({ value: [] as PortalKind[] }));
vi.mock('../usePortalSections', () => ({ usePortalKinds: () => kinds.value }));
vi.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ toggleTheme: vi.fn(), isDark: false }) }));
vi.mock('@/stores/authStore', () => ({ useAuthStore: { getState: () => ({ logout: vi.fn() }) } }));
vi.mock('../AppTopBar', () => ({
  default: ({ title, backTo }: { title: string; backTo?: string }) => <div data-testid="topbar" data-back={backTo}>{title}</div>,
}));

import UserPageFrame from '../UserPageFrame';

function renderFrame(): void {
  render(
    <MemoryRouter>
      <UserPageFrame className="page" title="Settings" backTo="/dashboard" backLabel="Back to dashboard">
        <p>page body</p>
      </UserPageFrame>
    </MemoryRouter>,
  );
}

describe('<UserPageFrame>', () => {
  beforeEach(() => {
    kinds.value = [];
  });

  it('should give a customer the same side menu as the dashboard, back to their dashboard', () => {
    renderFrame();
    expect(screen.getByTestId('topbar')).toHaveAttribute('data-back', '/dashboard');
    const menu = screen.getByRole('navigation', { name: 'Dashboard menu' });
    expect(Array.from(menu.querySelectorAll('a')).map((a) => a.textContent).slice(0, 6)).toEqual(['Dashboard', 'Analytics', 'Wallet', 'Property logbook', 'AI agents', 'Messages']);
    expect(screen.getByText('page body')).toBeInTheDocument();
  });

  it('should give a conveyancer the conveyancer side menu, and send back to the conveyancer dashboard', () => {
    kinds.value = ['conveyancer'];
    renderFrame();
    const menu = screen.getByRole('navigation', { name: 'Conveyancer portal menu' });
    expect(Array.from(menu.querySelectorAll('a')).map((a) => a.textContent).slice(0, 6)).toEqual(['Dashboard', 'Matters', 'Clients', 'Diary', 'Quotes', 'Invites']);
    expect(menu).not.toHaveTextContent(/Transactions|Analytics|Wallet|Property logbook|AI agents|Messages/);
    expect(screen.getByTestId('topbar')).toHaveAttribute('data-back', '/pro/conveyancer');
    expect(screen.getByText('page body')).toBeInTheDocument();
  });
});
