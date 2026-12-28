// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { signUp, lookupCompany } = vi.hoisted(() => ({ signUp: vi.fn(), lookupCompany: vi.fn() }));
vi.mock('../../../services/supabase.auth.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/supabase.auth.service')>();
  return { ...actual, supabaseAuthService: { ...actual.supabaseAuthService, signUp } };
});
// Mirrors the real UK company number pattern (8 digits, or 2-letter prefix +
// 6 digits) so validation tests below exercise the same normalise/invalid
// branches the real companies-house.service does.
const UK_COMPANY_NUMBER_RE = /^([0-9]{8}|[A-Z]{2}[0-9]{6})$/;
vi.mock('../../../services/companies-house.service', () => ({
  lookupCompany,
  normalizeCompanyNumber: (s: string) => {
    const cleaned = s.trim().toUpperCase();
    return UK_COMPANY_NUMBER_RE.test(cleaned) ? cleaned : null;
  },
}));

import RegisterEstateAgentPage from '../RegisterEstateAgentPage';
import { PENDING_ESTATE_AGENT_ORG_KEY } from '../../../services/supabase.auth.service';

/** Fills in step 1's required fields (agency, branch, redress scheme, membership number). */
function fillRequiredBusinessFields(): void {
  fireEvent.change(screen.getByLabelText(/agency name/i), { target: { value: 'Acme Homes' } });
  fireEvent.change(screen.getByLabelText(/branch/i), { target: { value: 'Sandy' } });
  fireEvent.change(screen.getByLabelText(/redress scheme/i), { target: { value: 'PRS' } });
  fireEvent.change(screen.getByLabelText(/membership number/i), { target: { value: 'PRS001' } });
}

const renderPage = () => render(<MemoryRouter><RegisterEstateAgentPage /></MemoryRouter>);

describe('<RegisterEstateAgentPage>', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');
    signUp.mockReset();
    lookupCompany.mockReset();
    lookupCompany.mockResolvedValue(null);
  });

  it('blocks step 1 until agency, branch, redress scheme and number are filled', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText(/agency name is required/i)).toBeInTheDocument();
  });

  it('submits signUp with role=agent and the pending org payload', async () => {
    signUp.mockResolvedValue({ error: null });
    renderPage();
    fillRequiredBusinessFields();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'longenough1' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'longenough1' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => expect(signUp).toHaveBeenCalled());
    const [, , meta] = signUp.mock.calls[0];
    expect(meta.role).toBe('agent');
    expect(meta[PENDING_ESTATE_AGENT_ORG_KEY]).toMatchObject({
      name: 'Acme Homes', branch: 'Sandy', redress_scheme: 'PRS', redress_number: 'PRS001',
      redress_pending: false, companies_house_number: null,
    });
    expect(await screen.findByText(/check your email/i)).toBeInTheDocument();
  });

  it('should block continue when the number is empty and membership is not pending', () => {
    renderPage();
    fillRequiredBusinessFields();
    fireEvent.change(screen.getByLabelText(/membership number/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText(/membership number is required/i)).toBeInTheDocument();
  });

  it('should let a pending agency continue without a number and send redress_number null', async () => {
    signUp.mockResolvedValue({ error: null });
    renderPage();
    fillRequiredBusinessFields();
    fireEvent.click(screen.getByLabelText(/membership pending/i));
    expect(screen.queryByLabelText(/membership number/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'longenough1' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'longenough1' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => expect(signUp).toHaveBeenCalled());
    const [, , meta] = signUp.mock.calls[0];
    expect(meta[PENDING_ESTATE_AGENT_ORG_KEY]).toMatchObject({
      redress_scheme: 'PRS', redress_number: null, redress_pending: true,
    });
  });

  it('blocks continue and shows an error when the Companies House number is dissolved', async () => {
    lookupCompany.mockResolvedValue({
      companyNumber: '12345678',
      name: 'Old Estates Ltd',
      status: 'dissolved',
      incorporatedOn: '2001-01-01',
      address: {},
      isActive: false,
    });
    renderPage();
    fillRequiredBusinessFields();
    fireEvent.change(screen.getByLabelText(/companies house number/i), { target: { value: '12345678' } });

    // Debounced lookup fires on a real 250ms timer — wait for the dissolved
    // status card to render before asserting Continue is blocked.
    await waitFor(() => expect(screen.getAllByText(/dissolved/i).length).toBeGreaterThan(0), { timeout: 2000 });

    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(
      screen.getByText(/this company is dissolved on companies house/i),
    ).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it('should fill an empty agency name with the Companies House registered name', async () => {
    lookupCompany.mockResolvedValue({
      companyNumber: '12345678', name: 'ACME HOMES LIMITED', status: 'active',
      incorporatedOn: '2015-03-01', address: {}, isActive: true,
    });
    renderPage();
    fireEvent.change(screen.getByLabelText(/companies house number/i), { target: { value: '12345678' } });
    await waitFor(() => expect(screen.getByLabelText(/agency name/i)).toHaveValue('ACME HOMES LIMITED'), { timeout: 2000 });
    expect(screen.queryByRole('button', { name: /use acme homes limited/i })).not.toBeInTheDocument();
  });

  it('should keep a typed agency name and offer the registered name when they differ', async () => {
    lookupCompany.mockResolvedValue({
      companyNumber: '12345678', name: 'ACME HOMES LIMITED', status: 'active',
      incorporatedOn: '2015-03-01', address: {}, isActive: true,
    });
    renderPage();
    fillRequiredBusinessFields();
    fireEvent.change(screen.getByLabelText(/companies house number/i), { target: { value: '12345678' } });
    const useName = await screen.findByRole('button', { name: /use acme homes limited/i }, { timeout: 2000 });
    expect(screen.getByLabelText(/agency name/i)).toHaveValue('Acme Homes');
    fireEvent.click(useName);
    expect(screen.getByLabelText(/agency name/i)).toHaveValue('ACME HOMES LIMITED');
    expect(screen.queryByRole('button', { name: /use acme homes limited/i })).not.toBeInTheDocument();
  });

  it('should not fill the agency name from a dissolved company', async () => {
    lookupCompany.mockResolvedValue({
      companyNumber: '12345678', name: 'OLD ESTATES LTD', status: 'dissolved',
      incorporatedOn: '2001-01-01', address: {}, isActive: false,
    });
    renderPage();
    fireEvent.change(screen.getByLabelText(/companies house number/i), { target: { value: '12345678' } });
    await waitFor(() => expect(screen.getAllByText(/dissolved/i).length).toBeGreaterThan(0), { timeout: 2000 });
    expect(screen.getByLabelText(/agency name/i)).toHaveValue('');
  });

  it('blocks continue and shows an error for a non-empty invalid Companies House number', () => {
    renderPage();
    fillRequiredBusinessFields();
    fireEvent.change(screen.getByLabelText(/companies house number/i), { target: { value: 'not-a-number' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(
      screen.getByText(/doesn't look like a valid companies house number/i),
    ).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it('sends the normalised Companies House number in the signup payload', async () => {
    signUp.mockResolvedValue({ error: null });
    renderPage();
    fillRequiredBusinessFields();
    fireEvent.change(screen.getByLabelText(/companies house number/i), { target: { value: '  sc123456  ' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'longenough1' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'longenough1' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => expect(signUp).toHaveBeenCalled());
    const [, , meta] = signUp.mock.calls[0];
    expect(meta[PENDING_ESTATE_AGENT_ORG_KEY]).toMatchObject({
      companies_house_number: 'SC123456',
    });
  });
  it('stores a seller invitation from ?invite= and says what happens to the sale after verification', async () => {
    localStorage.clear();
    const code = 'b'.repeat(64);
    signUp.mockResolvedValue({ error: null });
    render(<MemoryRouter initialEntries={[`/register/estate-agent?invite=${code}`]}><RegisterEstateAgentPage /></MemoryRouter>);
    expect(screen.getByTestId('agent-invite-note')).toHaveTextContent('the sale is added to your listings');
    expect(JSON.parse(localStorage.getItem('propxchain_pending_agent_invite') ?? '{}').path).toBe(`/agent/join/${code}`);

    fillRequiredBusinessFields();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'longenough1' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'longenough1' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByTestId('agent-invite-next')).toHaveTextContent('added to your listings');
  });

  it('ignores a malformed invite parameter', () => {
    localStorage.clear();
    render(<MemoryRouter initialEntries={['/register/estate-agent?invite=/dashboard']}><RegisterEstateAgentPage /></MemoryRouter>);
    expect(screen.queryByTestId('agent-invite-note')).not.toBeInTheDocument();
    expect(localStorage.getItem('propxchain_pending_invite_url')).toBeNull();
    expect(localStorage.getItem('propxchain_pending_agent_invite')).toBeNull();
  });

  it('should send the agency website as a bare host', async () => {
    signUp.mockResolvedValue({ error: null });
    renderPage();
    fillRequiredBusinessFields();
    fireEvent.change(screen.getByLabelText(/agency website/i), { target: { value: 'https://www.AcmeHomes.co.uk/' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'longenough1' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'longenough1' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => expect(signUp).toHaveBeenCalled());
    expect(signUp.mock.calls[0][2][PENDING_ESTATE_AGENT_ORG_KEY].website_host).toBe('acmehomes.co.uk');
  });

  it('should stop at step 1 when the website is not a web address', () => {
    renderPage();
    fillRequiredBusinessFields();
    fireEvent.change(screen.getByLabelText(/agency website/i), { target: { value: 'not a site' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText("That doesn't look like a website address. Check it or leave it blank.")).toBeInTheDocument();
  });
});
