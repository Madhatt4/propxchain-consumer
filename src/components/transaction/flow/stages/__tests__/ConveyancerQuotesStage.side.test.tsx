import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { ConveyancerQuotesStage } from '../ConveyancerQuotesStage';
import { quoteTransactionTypeFor, sideOfQuoteType } from '../conveyancerQuoteSide';
import type { ComponentProps } from 'react';
import type { ConveyancerQuote } from '../../../../providers/types';

const panelProps = vi.fn();
vi.mock('../../../../providers/ConveyancerPanel', () => ({
  ConveyancerPanel: (p: { transactionType: string }) => {
    panelProps(p);
    return <div data-testid="panel">panel:{p.transactionType}</div>;
  },
}));
vi.mock('../../../../providers/QuoteComparisonView', () => ({
  QuoteComparisonView: ({ quotes }: { quotes: ConveyancerQuote[] }) => (
    <div data-testid="comparison">{quotes.map((q) => q.id).join(',')}</div>
  ),
}));
vi.mock('../../../../providers/PexaFact', () => ({ PexaFact: () => null }));
const mockGetQuotes = vi.fn();
vi.mock('../../../../../services/conveyancerQuote.service', () => ({
  conveyancerQuoteService: { getQuotesForTransaction: (...a: unknown[]) => mockGetQuotes(...a) },
}));
vi.mock('../../../../../services/buyerPack.service', () => ({ loadBuyerPack: vi.fn().mockResolvedValue([]) }));
vi.mock('../../../../../utils/rightmoveStorage', () => ({
  getRightmoveData: () => null,
  getTitleNumber: () => null,
  syncListingFromChain: vi.fn().mockResolvedValue(null),
}));
vi.mock('../../../../../services/transactionFacts.service', () => ({
  seedTransactionFactsFromListing: vi.fn().mockResolvedValue(undefined),
  tenureLabel: () => undefined,
}));

const mockLoadReferral = vi.fn();
const mockRemoveSolicitor = vi.fn();
const mockRpc = vi.fn();
vi.mock('../../../../../services/icp.service', () => ({
  icpService: { removeSolicitor: (...a: unknown[]) => mockRemoveSolicitor(...a) },
}));
vi.mock('../../../../../lib/supabase', () => ({
  supabase: { rpc: (...a: unknown[]) => mockRpc(...a) },
}));
vi.mock('../../../../../services/conveyancerReferral.service', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../../services/conveyancerReferral.service')>();
  return { ...real, loadMyConveyancerReferral: (...a: unknown[]) => mockLoadReferral(...a) };
});

type Props = ComponentProps<typeof ConveyancerQuotesStage>;

function renderStage(overrides: Partial<Props>): void {
  render(
    <ConveyancerQuotesStage
      stageSide="buyer"
      viewerSide="buyer"
      transactionId="tx_1"
      postcode="SG19 1AA"
      partyName="Test Buyer"
      partyEmail="buyer@example.com"
      propertyAddress="1 Test Street"
      onQuotesRequested={vi.fn()}
      {...overrides}
    />,
  );
}

function quote(id: string, transactionType: string): ConveyancerQuote {
  return { id, transactionType, status: 'quoted', conveyancerName: 'Firm' } as ConveyancerQuote;
}

describe('quoteTransactionTypeFor', () => {
  it('should map a buyer on the buyer stage to purchase', () => {
    expect(quoteTransactionTypeFor('buyer', 'buyer')).toEqual({ ok: true, transactionType: 'purchase' });
  });

  it('should map a seller on the seller stage to sale', () => {
    expect(quoteTransactionTypeFor('seller', 'seller')).toEqual({ ok: true, transactionType: 'sale' });
  });

  it('should refuse when the viewer side is other or not loaded', () => {
    expect(quoteTransactionTypeFor('seller', 'other')).toEqual({ ok: false, reason: 'side_unknown' });
    expect(quoteTransactionTypeFor('buyer', undefined)).toEqual({ ok: false, reason: 'side_unknown' });
  });

  it('should refuse a viewer browsing the other side stage', () => {
    expect(quoteTransactionTypeFor('seller', 'buyer')).toEqual({ ok: false, reason: 'other_side' });
    expect(quoteTransactionTypeFor('buyer', 'seller')).toEqual({ ok: false, reason: 'other_side' });
  });
});

describe('sideOfQuoteType', () => {
  it('should treat purchase as buyer and sale or new-build as seller, as the backend does', () => {
    expect(sideOfQuoteType('purchase')).toBe('buyer');
    expect(sideOfQuoteType('sale')).toBe('seller');
    expect(sideOfQuoteType('new-build')).toBe('seller');
  });
});

describe('ConveyancerQuotesStage side', () => {
  beforeEach(() => {
    panelProps.mockClear();
    mockGetQuotes.mockReset().mockResolvedValue([]);
    mockLoadReferral.mockReset().mockResolvedValue(null);
  });

  it('should request estimates as purchase for the buyer', async () => {
    renderStage({ stageSide: 'buyer', viewerSide: 'buyer' });
    expect(await screen.findByTestId('panel')).toHaveTextContent('panel:purchase');
  });

  it('should request estimates as sale for the seller', async () => {
    renderStage({ stageSide: 'seller', viewerSide: 'seller' });
    expect(await screen.findByTestId('panel')).toHaveTextContent('panel:sale');
  });

  it('should not render the request panel and should say why when the side is unknown', async () => {
    renderStage({ stageSide: 'seller', viewerSide: 'other' });
    expect(await screen.findByRole('status')).toHaveTextContent(/couldn't confirm whether you're the buyer or the seller/);
    expect(panelProps).not.toHaveBeenCalled();
  });

  it('should not let a buyer request estimates from the seller stage', async () => {
    renderStage({ stageSide: 'seller', viewerSide: 'buyer' });
    expect(await screen.findByRole('status')).toHaveTextContent(/other side's conveyancer/);
    expect(panelProps).not.toHaveBeenCalled();
  });

  it('should show only the quotes for the stage side', async () => {
    mockGetQuotes.mockResolvedValue([quote('q-buy', 'purchase'), quote('q-sell', 'sale')]);
    renderStage({ stageSide: 'buyer', viewerSide: 'buyer' });
    await waitFor(() => expect(screen.getByTestId('comparison')).toHaveTextContent('q-buy'));
    expect(screen.getByTestId('comparison')).not.toHaveTextContent('q-sell');
  });
});

const invitedPick = {
  referralId: 'r1',
  firmName: 'Picked & Co',
  agencyName: 'Test Agency',
  feePence: 25000,
  feeVatIncluded: true,
  status: 'invited' as const,
  expiresAt: null,
};

describe('ConveyancerQuotesStage agent pick', () => {
  beforeEach(() => {
    panelProps.mockClear();
    mockGetQuotes.mockReset().mockResolvedValue([]);
    mockLoadReferral.mockReset().mockResolvedValue(invitedPick);
    mockRemoveSolicitor.mockReset().mockResolvedValue({ ok: null });
    mockRpc.mockReset().mockResolvedValue({ data: true, error: null });
  });

  it('should show the referral fee line instead of the estimate panel', async () => {
    renderStage({ stageSide: 'seller', viewerSide: 'seller' });
    expect(await screen.findByTestId('conveyancer-referral-line')).toHaveTextContent(
      'Test Agency chose Picked & Co as your conveyancer. Picked & Co pays Test Agency a referral fee of £250 (including VAT) for introducing you.',
    );
    expect(mockLoadReferral).toHaveBeenCalledWith('tx_1', 'seller');
    expect(panelProps).not.toHaveBeenCalled();
  });

  it('should not ask for the pick on the other side\'s stage', async () => {
    renderStage({ stageSide: 'seller', viewerSide: 'buyer' });
    await screen.findByRole('status');
    expect(mockLoadReferral).not.toHaveBeenCalled();
  });

  it('should turn an invited pick down and open the panel', async () => {
    renderStage({ stageSide: 'seller', viewerSide: 'seller' });
    fireEvent.click(await screen.findByRole('button', { name: 'Choose a different conveyancer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, choose another firm' }));
    expect(await screen.findByTestId('panel')).toHaveTextContent('panel:sale');
    expect(mockRemoveSolicitor).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledWith('decline_conveyancer_referral', { p_referral_id: 'r1' });
  });

  it('should take a joined firm off the chain before turning the pick down', async () => {
    mockLoadReferral.mockResolvedValue({ ...invitedPick, status: 'joined' });
    renderStage({
      stageSide: 'buyer',
      viewerSide: 'buyer',
      joinedConveyancer: { firmName: 'Picked & Co' } as Props['joinedConveyancer'],
    });
    expect(await screen.findByTestId('conveyancer-joined')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Choose a different conveyancer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, choose another firm' }));
    expect(await screen.findByTestId('panel')).toHaveTextContent('panel:purchase');
    expect(mockRemoveSolicitor).toHaveBeenCalledWith('tx_1', { buyer: null });
    expect(screen.queryByTestId('conveyancer-joined')).not.toBeInTheDocument();
  });

  it('should keep the firm and say why when the chain refuses', async () => {
    mockLoadReferral.mockResolvedValue({ ...invitedPick, status: 'joined' });
    mockRemoveSolicitor.mockResolvedValue({ err: 'Not allowed' });
    renderStage({ stageSide: 'seller', viewerSide: 'seller' });
    fireEvent.click(await screen.findByRole('button', { name: 'Choose a different conveyancer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, choose another firm' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not allowed');
    expect(mockRpc).not.toHaveBeenCalled();
    expect(panelProps).not.toHaveBeenCalled();
  });
});

describe('ConveyancerQuotesStage agent pick failures', () => {
  beforeEach(() => {
    panelProps.mockClear();
    mockGetQuotes.mockReset().mockResolvedValue([]);
    mockLoadReferral.mockReset().mockResolvedValue({ ...invitedPick, status: 'joined' });
    mockRemoveSolicitor.mockReset().mockResolvedValue({ ok: null });
    mockRpc.mockReset();
  });

  it('should retry only the unfinished step when turning the pick down fails after the firm was removed', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'Network down' } }).mockResolvedValue({ data: true, error: null });
    renderStage({ stageSide: 'seller', viewerSide: 'seller', joinedConveyancer: { firmName: 'Picked & Co' } as Props['joinedConveyancer'] });
    fireEvent.click(await screen.findByRole('button', { name: 'Choose a different conveyancer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, choose another firm' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Picked & Co is off this transaction, but we couldn\'t finish: Network down');
    expect(screen.queryByRole('button', { name: 'Keep Picked & Co' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('conveyancer-joined')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('panel')).toHaveTextContent('panel:sale');
    expect(mockRemoveSolicitor).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledTimes(2);
  });

  it('should not open the estimate panel when the agent pick could not be checked', async () => {
    mockLoadReferral.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(null);
    renderStage({ stageSide: 'seller', viewerSide: 'seller' });
    expect(await screen.findByRole('alert')).toHaveTextContent("couldn’t check whether your estate agent has picked a conveyancer");
    expect(panelProps).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('panel')).toHaveTextContent('panel:sale');
  });
});

describe('ConveyancerQuotesStage agent pick that changed while open', () => {
  beforeEach(() => {
    panelProps.mockClear();
    mockGetQuotes.mockReset().mockResolvedValue([]);
    mockRemoveSolicitor.mockReset().mockResolvedValue({ ok: null });
    mockRpc.mockReset().mockResolvedValue({ data: true, error: null });
  });

  it('should take the firm off the chain when it joined after the page loaded', async () => {
    mockLoadReferral.mockReset().mockResolvedValueOnce(invitedPick).mockResolvedValue({ ...invitedPick, status: 'joined' });
    renderStage({
      stageSide: 'buyer',
      viewerSide: 'buyer',
      joinedConveyancer: { firmName: 'Picked & Co' } as Props['joinedConveyancer'],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Choose a different conveyancer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, choose another firm' }));
    expect(await screen.findByTestId('panel')).toHaveTextContent('panel:purchase');
    expect(mockRemoveSolicitor).toHaveBeenCalledWith('tx_1', { buyer: null });
    expect(screen.queryByTestId('conveyancer-joined')).not.toBeInTheDocument();
  });

  it('should just open the panel when the pick already ended elsewhere', async () => {
    mockLoadReferral.mockReset().mockResolvedValueOnce(invitedPick).mockResolvedValue(null);
    renderStage({ stageSide: 'seller', viewerSide: 'seller' });
    fireEvent.click(await screen.findByRole('button', { name: 'Choose a different conveyancer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, choose another firm' }));
    expect(await screen.findByTestId('panel')).toHaveTextContent('panel:sale');
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

describe('loadMyConveyancerReferral', () => {
  it('should treat an invitation that ran out as no pick', async () => {
    const real = await vi.importActual<typeof import('../../../../../services/conveyancerReferral.service')>('../../../../../services/conveyancerReferral.service');
    const row = { referral_id: 'r1', firm_name: 'F', agency_name: 'A', fee_pence: 1, fee_vat_included: true, status: 'invited', expires_at: '2020-01-01T00:00:00Z' };
    mockRpc.mockReset().mockResolvedValue({ data: [row], error: null });
    expect(await real.loadMyConveyancerReferral('tx_1', 'seller')).toBeNull();
    mockRpc.mockResolvedValue({ data: [{ ...row, expires_at: '2999-01-01T00:00:00Z' }], error: null });
    expect((await real.loadMyConveyancerReferral('tx_1', 'seller'))?.firmName).toBe('F');
  });
});

describe('referralFeeText', () => {
  it('should show pence only when there are any', async () => {
    const { referralFeeText } = await import('../../../../../services/conveyancerReferral.service');
    expect(referralFeeText(25000, true)).toBe('£250 (including VAT)');
    expect(referralFeeText(12345, false)).toBe('£123.45 (plus VAT)');
    expect(referralFeeText(150000, false)).toBe('£1,500 (plus VAT)');
  });
});
