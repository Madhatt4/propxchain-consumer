// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import { MediaStrip } from '../MediaStrip';

function setToday(isoDateTime: string): void {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(isoDateTime));
}

describe('landing media strip', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should show both items once the article publish date has arrived', () => {
    setToday('2026-12-18T12:00:00');

    render(<MediaStrip />);

    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('should show only the report before the article publish date', () => {
    setToday('2026-12-11T12:00:00');

    render(<MediaStrip />);

    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText('Smart Property Data 2026')).toBeInTheDocument();
    expect(screen.queryByText("Today's Conveyancer")).not.toBeInTheDocument();
  });

  it('should show the article on its publish date', () => {
    setToday('2026-12-17T09:00:00');

    render(<MediaStrip />);

    expect(screen.getByText("Today's Conveyancer")).toBeInTheDocument();
  });

  it('should list the newest item first', () => {
    setToday('2026-12-18T12:00:00');

    render(<MediaStrip />);

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent("Today's Conveyancer");
    expect(links[1]).toHaveTextContent('Smart Property Data 2026');
  });

  it('should render nothing when nothing is published', () => {
    setToday('2026-01-01T12:00:00');

    const { container } = render(<MediaStrip />);

    expect(container).toBeEmptyDOMElement();
  });

  it('should label the section as featured in', () => {
    setToday('2026-12-18T12:00:00');

    render(<MediaStrip />);

    expect(screen.getByText('As featured in')).toBeInTheDocument();
  });

  it('should link each item to its href in a new tab without leaking the opener', () => {
    setToday('2026-12-18T12:00:00');

    render(<MediaStrip />);

    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual([
      'https://todaysconveyancer.co.uk/not-known-ta6s-favourite-hidingplace/',
      'https://clc-uk.org/wp-content/uploads/2026/11/Smart-Property-Data-2026-Final-for-publication.pdf',
    ]);
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
    }
  });

  it('should not mark media links as sponsored or nofollow', () => {
    setToday('2026-12-18T12:00:00');

    render(<MediaStrip />);

    for (const link of screen.getAllByRole('link')) {
      const rel = link.getAttribute('rel') ?? '';
      expect(rel).not.toContain('sponsored');
      expect(rel).not.toContain('nofollow');
    }
  });
});
