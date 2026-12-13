// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ListingGallery } from '../ListingGallery';

import type { ListingImage } from '@/types/listing.types';

const ADDRESS = '12 High Street, Sandy';

const photos = (count: number): ListingImage[] =>
  Array.from({ length: count }, (_, index) => ({ url: `https://example.test/photo-${index + 1}.jpg`, caption: '' }));

function renderGallery(count: number, floorplanUrl: string | null = null): void {
  render(<ListingGallery images={photos(count)} floorplanUrl={floorplanUrl} address={ADDRESS} />);
}

const heroSrc = (): string | null => screen.getByAltText(ADDRESS).getAttribute('src');

describe('ListingGallery', () => {
  it('should open on the first photo and say how many there are', () => {
    renderGallery(7);

    expect(heroSrc()).toBe('https://example.test/photo-1.jpg');
    expect(screen.getByText('1 / 7')).toBeInTheDocument();
  });

  it('should reach photos beyond the five thumbnails with the next arrow', () => {
    renderGallery(7);

    for (let press = 0; press < 6; press += 1) fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));

    expect(heroSrc()).toBe('https://example.test/photo-7.jpg');
    expect(screen.getByText('7 / 7')).toBeInTheDocument();
  });

  it('should wrap from the last photo back to the first', () => {
    renderGallery(3);

    for (let press = 0; press < 3; press += 1) fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));

    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });

  it('should wrap from the first photo back to the last', () => {
    renderGallery(3);

    fireEvent.click(screen.getByRole('button', { name: 'Previous photo' }));

    expect(screen.getByText('3 / 3')).toBeInTheDocument();
  });

  it('should jump to the photo whose thumbnail is picked', () => {
    renderGallery(4);

    fireEvent.click(screen.getByRole('button', { name: 'Show photo 3' }));

    expect(heroSrc()).toBe('https://example.test/photo-3.jpg');
  });

  it('should show no arrows or thumbnails for a single photo', () => {
    renderGallery(1);

    expect(screen.queryByRole('button', { name: 'Next photo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show photo 1' })).not.toBeInTheDocument();
  });

  it('should show a placeholder and no counter when there are no photos', () => {
    renderGallery(0);

    expect(screen.queryByAltText(ADDRESS)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/ 0/)).not.toBeInTheDocument();
  });

  it('should offer the floor plan only when the listing has one', () => {
    renderGallery(2);

    expect(screen.queryByRole('button', { name: 'Floor plan' })).not.toBeInTheDocument();
  });

  it('should swap the photos for the floor plan when it is chosen', () => {
    renderGallery(2, 'https://example.test/plan.png');

    fireEvent.click(screen.getByRole('button', { name: 'Floor plan' }));

    expect(screen.getByAltText(`Floor plan of ${ADDRESS}`)).toHaveAttribute('src', 'https://example.test/plan.png');
    expect(screen.queryByAltText(ADDRESS)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Floor plan' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('should fall back to the last photo when the listing is replaced by one with fewer photos', () => {
    const { rerender } = render(<ListingGallery images={photos(7)} floorplanUrl={null} address={ADDRESS} />);
    for (let press = 0; press < 6; press += 1) fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));

    rerender(<ListingGallery images={photos(2)} floorplanUrl={null} address={ADDRESS} />);

    expect(heroSrc()).toBe('https://example.test/photo-2.jpg');
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
  });

  it('should show every thumbnail when two photos share the same address', () => {
    const twins = [{ url: 'https://example.test/same.jpg', caption: '' }, { url: 'https://example.test/same.jpg', caption: '' }];
    render(<ListingGallery images={twins} floorplanUrl={null} address={ADDRESS} />);

    expect(screen.getAllByRole('button', { name: /Show photo/ })).toHaveLength(2);
  });

  it('should come back to the same photo after looking at the floor plan', () => {
    renderGallery(3, 'https://example.test/plan.png');
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));

    fireEvent.click(screen.getByRole('button', { name: 'Floor plan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Photos' }));

    expect(heroSrc()).toBe('https://example.test/photo-2.jpg');
  });
});
