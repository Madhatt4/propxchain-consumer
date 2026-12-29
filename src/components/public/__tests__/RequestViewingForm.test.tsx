// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/services/viewingRequest.service', async () => {
  const actual = await vi.importActual<typeof import('@/services/viewingRequest.service')>('@/services/viewingRequest.service');
  return { ...actual, sendViewingRequest: vi.fn(), fetchViewingSlots: vi.fn() };
});

const { turnstileApi } = vi.hoisted(() => ({
  turnstileApi: { render: vi.fn(() => 'widget-1'), reset: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/lib/turnstile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/turnstile')>()),
  loadTurnstile: () => Promise.resolve(turnstileApi),
}));

import type { TurnstileRenderOptions } from '@/lib/turnstile';
import { SLOT_TAKEN_MESSAGE, fetchViewingSlots, sendViewingRequest } from '@/services/viewingRequest.service';
import { RequestViewingForm } from '../RequestViewingForm';

const mockSend = vi.mocked(sendViewingRequest);
const mockSlots = vi.mocked(fetchViewingSlots);
const SATURDAY_TEN = '2026-12-05T10:00:00.000Z';
const SATURDAY_HALF_TEN = '2026-12-05T10:30:00.000Z';

function renderForm(): void {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RequestViewingForm slug="acme-homes-sg19-abc123" agencyName="Acme Homes" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function fill(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('RequestViewingForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');
    mockSend.mockReset();
    mockSend.mockResolvedValue(undefined);
    mockSlots.mockReset();
    mockSlots.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('should say who receives the details before anything is typed', () => {
    renderForm();
    expect(screen.getByText(/Your details go to Acme Homes, the estate agent for this property/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'How PropXchain handles your details' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByLabelText('Your name')).toHaveAttribute('maxlength', '120');
    expect(screen.getByLabelText('When could you view? (optional)')).toHaveAttribute('maxlength', '300');
  });

  it('should send what was typed for this property, with marketing consent off unless ticked', async () => {
    renderForm();
    fill('Your name', 'Jane Smith');
    fill('Email', 'jane@example.com');
    fill('Phone (optional)', '07700 900123');
    fill('When could you view? (optional)', 'Saturday morning');
    fill('Message (optional)', 'Is there parking?');
    fireEvent.click(screen.getByRole('button', { name: 'Request a viewing' }));
    await waitFor(() => expect(mockSend).toHaveBeenCalledWith({
      slug: 'acme-homes-sg19-abc123', name: 'Jane Smith', email: 'jane@example.com', phone: '07700 900123',
      preferredTimes: 'Saturday morning', message: 'Is there parking?', marketingConsent: false, website: '', slotStartsAt: '',
    }));
    expect(await screen.findByRole('status')).toHaveTextContent('Acme Homes has your request and will contact you to arrange a viewing.');
    expect(screen.queryByRole('button', { name: 'Request a viewing' })).not.toBeInTheDocument();
  });

  it('should pass consent on only when the box is ticked', async () => {
    renderForm();
    fill('Your name', 'Jane Smith');
    fill('Email', 'jane@example.com');
    fireEvent.click(screen.getByRole('checkbox', { name: /Acme Homes may email me about other properties/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Request a viewing' }));
    await waitFor(() => expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ marketingConsent: true })));
  });

  it('should ask for a name and a real email address, and send nothing without them', async () => {
    renderForm();
    fill('Email', 'not-an-email');
    fill('Phone (optional)', 'ring me');
    fireEvent.click(screen.getByRole('button', { name: 'Request a viewing' }));
    expect(await screen.findByText('Enter your name')).toBeInTheDocument();
    expect(screen.getByText('Enter your email address')).toBeInTheDocument();
    expect(screen.getByText('Enter a phone number, or leave this blank')).toBeInTheDocument();
    expect(screen.getByLabelText('Your name')).toHaveAttribute('aria-invalid', 'true');
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('should keep what was typed and show the reason when sending fails', async () => {
    mockSend.mockRejectedValue(new Error('Your request could not be sent. Please try again.'));
    renderForm();
    fill('Your name', 'Jane Smith');
    fill('Email', 'jane@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Request a viewing' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your request could not be sent. Please try again.');
    expect(screen.getByLabelText('Your name')).toHaveValue('Jane Smith');
  });

  it('should keep the trap field for bots out of the way of people and screen readers', () => {
    renderForm();
    const trap = document.getElementById('viewing-request-website')!;
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('should offer no time picker when the agent has set no times', async () => {
    renderForm();
    await waitFor(() => expect(mockSlots).toHaveBeenCalledWith('acme-homes-sg19-abc123'));
    expect(screen.queryByLabelText('Pick a time (optional)')).not.toBeInTheDocument();
  });

  it('should offer the free times of the agent by day and send the one picked', async () => {
    mockSlots.mockResolvedValue([SATURDAY_TEN, SATURDAY_HALF_TEN]);
    renderForm();
    const picker = await screen.findByLabelText('Pick a time (optional)');
    expect(screen.getByRole('group', { name: 'Saturday 5 December' })).toBeInTheDocument();
    fireEvent.change(picker, { target: { value: SATURDAY_HALF_TEN } });
    fill('Your name', 'Jane Smith');
    fill('Email', 'jane@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Request a viewing' }));
    await waitFor(() => expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ slotStartsAt: SATURDAY_HALF_TEN })));
    expect(await screen.findByRole('status')).toHaveTextContent('Acme Homes has your request for Saturday 5 December at 10:30 and will confirm the viewing by email.');
  });

  it('should clear a time someone else has just taken and fetch the free times again', async () => {
    mockSlots.mockResolvedValue([SATURDAY_TEN]);
    mockSend.mockRejectedValue(new Error(SLOT_TAKEN_MESSAGE));
    renderForm();
    fireEvent.change(await screen.findByLabelText('Pick a time (optional)'), { target: { value: SATURDAY_TEN } });
    fill('Your name', 'Jane Smith');
    fill('Email', 'jane@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Request a viewing' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(SLOT_TAKEN_MESSAGE);
    expect(screen.getByLabelText('Pick a time (optional)')).toHaveValue('');
    await waitFor(() => expect(mockSlots).toHaveBeenCalledTimes(2));
  });

  describe('with the bot check switched on', () => {
    beforeEach(() => {
      vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
    });

    async function passCheck(token: string): Promise<void> {
      await waitFor(() => expect(turnstileApi.render).toHaveBeenCalled());
      const [, options] = turnstileApi.render.mock.lastCall as unknown as [HTMLElement, TurnstileRenderOptions];
      act(() => options.callback(token));
    }

    it('should wait for the check, then send its token with the request', async () => {
      renderForm();
      fill('Your name', 'Jane Smith');
      fill('Email', 'jane@example.com');
      expect(screen.getByRole('button', { name: 'Request a viewing' })).toBeDisabled();
      await passCheck('tok-1');
      fireEvent.click(screen.getByRole('button', { name: 'Request a viewing' }));
      await waitFor(() => expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ turnstileToken: 'tok-1' })));
      expect(await screen.findByRole('status')).toBeInTheDocument();
    });

    it('should ask for a fresh check after a failed send, because a token works once', async () => {
      mockSend.mockRejectedValue(new Error('Your request could not be sent. Please try again.'));
      renderForm();
      fill('Your name', 'Jane Smith');
      fill('Email', 'jane@example.com');
      await passCheck('tok-1');
      fireEvent.click(screen.getByRole('button', { name: 'Request a viewing' }));
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      await waitFor(() => expect(turnstileApi.reset).toHaveBeenCalledWith('widget-1'));
      expect(screen.getByRole('button', { name: 'Request a viewing' })).toBeDisabled();
    });

    it('should keep the check when a mistake in the form stops it being sent', async () => {
      renderForm();
      await passCheck('tok-1');
      fireEvent.click(screen.getByRole('button', { name: 'Request a viewing' }));
      expect(await screen.findByText('Enter your name')).toBeInTheDocument();
      expect(turnstileApi.reset).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Request a viewing' })).toBeEnabled();
    });
  });
});
