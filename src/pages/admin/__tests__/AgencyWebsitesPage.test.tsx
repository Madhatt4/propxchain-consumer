// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});
vi.mock('@/components/admin/AdminPageFrame', () => ({
  default: ({ title, children }: { title: string; children: ReactNode }) => (
    <div>
      <header>{title}</header>
      {children}
    </div>
  ),
}));
const useIsAdmin = vi.fn();
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => useIsAdmin() }));
const listAgencyWebsites = vi.fn();
const setAgencyWebsiteApproval = vi.fn();
vi.mock('@/services/agencyWebsites.service', async () => {
  const actual = await vi.importActual<typeof import('@/services/agencyWebsites.service')>('@/services/agencyWebsites.service');
  return {
    ...actual,
    listAgencyWebsites: () => listAgencyWebsites(),
    setAgencyWebsiteApproval: (...args: unknown[]) => setAgencyWebsiteApproval(...args),
  };
});

import AgencyWebsitesPage from '../AgencyWebsitesPage';

const waiting = { organisationId: 'o1', name: 'Smith & Co', branch: 'Sandy', websiteHost: 'smithandco.co.uk', approvedHost: null, approvedAt: null };
const changed = { organisationId: 'o2', name: 'Jones', branch: null, websiteHost: 'jones-new.co.uk', approvedHost: 'jones.co.uk', approvedAt: '2026-12-01T00:00:00Z' };
const approved = { organisationId: 'o3', name: 'Brown', branch: null, websiteHost: 'brown.co.uk', approvedHost: 'brown.co.uk', approvedAt: '2026-12-01T00:00:00Z' };

function renderPage(): void {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><AgencyWebsitesPage /></MemoryRouter></QueryClientProvider>);
}

describe('AgencyWebsitesPage', () => {
  beforeEach(() => {
    [mockNavigate, useIsAdmin, listAgencyWebsites, setAgencyWebsiteApproval].forEach((m) => m.mockReset());
    useIsAdmin.mockReturnValue({ isAdmin: true, isLoading: false });
    listAgencyWebsites.mockResolvedValue([waiting, changed, approved]);
    setAgencyWebsiteApproval.mockResolvedValue(undefined);
  });

  it('should send anyone who is not an admin away without loading agencies', async () => {
    useIsAdmin.mockReturnValue({ isAdmin: false, isLoading: false });
    renderPage();
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/dashboard'));
    expect(listAgencyWebsites).not.toHaveBeenCalled();
  });

  it('should show each agency with whether its website waits for approval', async () => {
    renderPage();
    expect(await screen.findByText('Smith & Co')).toBeInTheDocument();
    expect(screen.getByText('Waiting for approval')).toBeInTheDocument();
    expect(screen.getByText('Waiting: changed from jones.co.uk')).toBeInTheDocument();
    expect(screen.getByText('Approved')).toBeInTheDocument();
  });

  it('should approve the exact address the agency gave', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve smithandco.co.uk' }));
    await waitFor(() => expect(setAgencyWebsiteApproval).toHaveBeenCalledWith('o1', 'smithandco.co.uk'));
  });

  it('should withdraw an approval', async () => {
    renderPage();
    await screen.findByText('Brown');
    fireEvent.click(screen.getAllByRole('button', { name: 'Withdraw approval' })[1]);
    await waitFor(() => expect(setAgencyWebsiteApproval).toHaveBeenCalledWith('o3', null));
  });

  it('should show why an approval failed', async () => {
    setAgencyWebsiteApproval.mockRejectedValue(new Error('the agency has changed its website since this page loaded'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve smithandco.co.uk' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('changed its website since this page loaded');
  });
});
