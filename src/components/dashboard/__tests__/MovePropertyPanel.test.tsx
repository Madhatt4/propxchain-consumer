// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MovePropertyPanel } from '../MovePropertyPanel';

const mocks = vi.hoisted(() => ({ getRightmoveData: vi.fn(), usePostcodePoint: vi.fn() }));

vi.mock('@/utils/rightmoveStorage', () => ({ getRightmoveData: mocks.getRightmoveData }));
vi.mock('../usePostcodePoint', () => ({ usePostcodePoint: mocks.usePostcodePoint }));
vi.mock('@/components/transaction/flow/ListingGallery', () => ({
  ListingGallery: ({ address }: { address: string }) => <div>GALLERY {address}</div>,
}));
vi.mock('@/components/transaction/report/ReportMap', () => ({
  ReportMap: ({ lat, caption }: { lat: number; caption: string }) => <div>MAP {lat} {caption}</div>,
}));

const LISTING = { address: '1 High Street', postcode: 'AB1 2CD', images: [{ url: 'a.jpg' }], floorplanUrl: null };

const renderPanel = () => render(<MovePropertyPanel txId="tx-1" address="Fallback" postcode="AB1 2CD" />);

describe('MovePropertyPanel', () => {
  beforeEach(() => {
    mocks.getRightmoveData.mockReset();
    mocks.usePostcodePoint.mockReset();
    mocks.getRightmoveData.mockReturnValue(null);
    mocks.usePostcodePoint.mockReturnValue(null);
  });

  it('should render nothing when there is no listing media and no location', () => {
    const { container } = renderPanel();

    expect(container).toBeEmptyDOMElement();
  });

  it('should show photos and the map when both exist', () => {
    mocks.getRightmoveData.mockReturnValue(LISTING);
    mocks.usePostcodePoint.mockReturnValue({ lat: 52.1, lng: -0.3 });
    renderPanel();

    expect(screen.getByText('GALLERY 1 High Street')).toBeInTheDocument();
    expect(screen.getByText(/MAP 52.1 Approximate location/)).toBeInTheDocument();
  });

  it('should show only the map when the move has no listing media', () => {
    mocks.usePostcodePoint.mockReturnValue({ lat: 52.1, lng: -0.3 });
    renderPanel();

    expect(screen.queryByText(/GALLERY/)).not.toBeInTheDocument();
    expect(screen.getByText(/MAP/)).toBeInTheDocument();
  });

  it('should keep the gallery in one grid cell so its switch, photo and thumbnails stay together', () => {
    mocks.getRightmoveData.mockReturnValue(LISTING);
    mocks.usePostcodePoint.mockReturnValue({ lat: 52.1, lng: -0.3 });
    renderPanel();

    expect(screen.getByTestId('move-gallery')).toContainElement(screen.getByText('GALLERY 1 High Street'));
    expect(screen.getByTestId('move-property-panel').children).toHaveLength(2);
  });

  it('should use the full width when only one of the photos and the map is shown', () => {
    mocks.usePostcodePoint.mockReturnValue({ lat: 52.1, lng: -0.3 });
    renderPanel();

    expect(screen.getByTestId('move-property-panel')).not.toHaveClass('md:grid-cols-2');
  });

  it('should split into two columns when both are shown', () => {
    mocks.getRightmoveData.mockReturnValue(LISTING);
    mocks.usePostcodePoint.mockReturnValue({ lat: 52.1, lng: -0.3 });
    renderPanel();

    expect(screen.getByTestId('move-property-panel')).toHaveClass('md:grid-cols-2');
  });

  it('should show a floor plan on its own as media', () => {
    mocks.getRightmoveData.mockReturnValue({ ...LISTING, images: [], floorplanUrl: 'plan.png' });
    renderPanel();

    expect(screen.getByText('GALLERY 1 High Street')).toBeInTheDocument();
  });

  it('should look the location up from the listing postcode when the move has none', () => {
    mocks.getRightmoveData.mockReturnValue(LISTING);
    render(<MovePropertyPanel txId="tx-1" address="x" postcode="" />);

    expect(mocks.usePostcodePoint).toHaveBeenCalledWith('AB1 2CD');
  });

  it('should treat a whitespace-only postcode as missing and fall back to the listing', () => {
    mocks.getRightmoveData.mockReturnValue(LISTING);
    render(<MovePropertyPanel txId="tx-1" address="x" postcode="   " />);

    expect(mocks.usePostcodePoint).toHaveBeenCalledWith('AB1 2CD');
  });
});
