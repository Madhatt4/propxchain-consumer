// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { BroadbandSection } from '../BroadbandSection';
import type { ReportBroadband } from '../../../../hooks/useReportBroadband';

const show = (broadband: ReportBroadband, onRetry?: () => void): void => {
  render(<BroadbandSection broadband={broadband} onRetry={onRetry} />);
};

describe('BroadbandSection', () => {
  it('should show download and upload speeds with thousands separators', () => {
    show({ maxDownMbps: 1000, maxUpMbps: 220 });
    expect(screen.getByText('Up to 1,000 Mbps download and 220 Mbps upload.')).toBeInTheDocument();
    expect(screen.getByText(/not what the current owner pays for/)).toBeInTheDocument();
  });

  it('should leave upload out when Ofcom gives none', () => {
    show({ maxDownMbps: 80, maxUpMbps: null });
    expect(screen.getByText('Up to 80 Mbps download.')).toBeInTheDocument();
  });

  it('should ask a signed-out visitor to sign in', () => {
    show('signed-out');
    expect(screen.getByText('Broadband speeds show when you’re signed in.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  });

  it('should point to Ofcom’s checker when there is no single match', () => {
    show('no-match');
    expect(screen.getByText('We couldn’t match this address to Ofcom’s records.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ofcom’s own checker' })).toHaveAttribute('href', 'https://checker.ofcom.org.uk/');
  });

  it('should offer a retry when Ofcom does not answer', () => {
    const onRetry = vi.fn();
    show('unavailable', onRetry);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('should say it is checking while the lookup runs', () => {
    show('checking');
    expect(screen.getByText('Checking Ofcom…')).toBeInTheDocument();
  });
});
