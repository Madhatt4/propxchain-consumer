// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import { MediaStrip } from '../MediaStrip';

function setToday(isoDateTime: string): void {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(isoDateTime));
}

const UPCOMING_ARTICLE_TITLE = '"Not known": the TA6\'s favourite hiding place';

describe('landing media strip', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should show every item once the article publish date has arrived', () => {
    setToday('2026-12-18T12:00:00');

    render(<MediaStrip />);

    expect(screen.getAllByRole('link')).toHaveLength(6);
  });

  it('should hold back the upcoming article before its publish date', () => {
    setToday('2026-12-11T12:00:00');

    render(<MediaStrip />);

    expect(screen.getAllByRole('link')).toHaveLength(5);
    expect(screen.getByText('Smart Property Data 2026')).toBeInTheDocument();
    expect(screen.queryByText(UPCOMING_ARTICLE_TITLE)).not.toBeInTheDocument();
  });

  it('should show the article on its publish date', () => {
    setToday('2026-12-17T09:00:00');

    render(<MediaStrip />);

    expect(screen.getByText(UPCOMING_ARTICLE_TITLE)).toBeInTheDocument();
  });

  it('should list the newest item first', () => {
    setToday('2026-12-18T12:00:00');

    render(<MediaStrip />);

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent(UPCOMING_ARTICLE_TITLE);
    expect(links[1]).toHaveTextContent('Pathmonk');
    expect(links[2]).toHaveTextContent('Smart Property Data 2026');
    expect(links[3]).toHaveTextContent("Today's Conveyancer");
    expect(links[4]).toHaveTextContent('The Intermediary');
    expect(links[5]).toHaveTextContent('IFA Magazine');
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
      'https://www.youtube.com/watch?t=20&v=u-7P9v6f23s',
      'https://clc-uk.org/wp-content/uploads/2026/11/Smart-Property-Data-2026-Final-for-publication.pdf',
      'https://todaysconveyancer.co.uk/hackathons-proves-home-moving-data-can-shared-securely-real-time/',
      'https://theintermediary.co.uk/2026/06/opda-collaborates-with-proptech-firms-to-test-seamless-data-sharing/',
      'https://ifamagazine.com/property-data-sharing-project-aims-to-speed-up/',
    ]);
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
    }
  });

  it('should show a self-hosted thumbnail on the video card only', () => {
    setToday('2026-12-18T12:00:00');

    render(<MediaStrip />);

    const thumbnails = screen.getAllByRole('img');
    expect(thumbnails).toHaveLength(1);
    expect(thumbnails[0]).toHaveAttribute('src', '/images/media-pathmonk-marc-hatton.webp');
    expect(thumbnails[0]).toHaveAccessibleName('Marc Hatton, Director of PropXchain, interviewed by Pathmonk');
    expect(screen.getByRole('link', { name: /Pathmonk/ })).toContainElement(thumbnails[0]);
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
