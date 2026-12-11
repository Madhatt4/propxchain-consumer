// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect } from 'vitest';

import { publishedMedia, type MediaItem } from '../media';

function itemDated(publishedOn: string): MediaItem {
  return {
    outlet: `Outlet ${publishedOn}`,
    kind: 'Article',
    title: `Title ${publishedOn}`,
    href: `https://example.com/${publishedOn}`,
    publishedOn,
  };
}

describe('publishedMedia', () => {
  it('should hide an item dated tomorrow', () => {
    const items = [itemDated('2026-12-12')];

    const result = publishedMedia(items, new Date(2026, 11, 11, 23, 59));

    expect(result).toEqual([]);
  });

  it('should show an item dated today', () => {
    const items = [itemDated('2026-12-11')];

    const result = publishedMedia(items, new Date(2026, 11, 11, 0, 0));

    expect(result).toEqual(items);
  });

  it('should show an item dated in the past', () => {
    const items = [itemDated('2026-11-23')];

    const result = publishedMedia(items, new Date(2026, 11, 11));

    expect(result).toEqual(items);
  });

  it('should sort newest first', () => {
    const items = [itemDated('2026-11-01'), itemDated('2026-12-05'), itemDated('2026-11-23')];

    const result = publishedMedia(items, new Date(2026, 11, 11));

    expect(result.map((item) => item.publishedOn)).toEqual([
      '2026-12-05',
      '2026-11-23',
      '2026-11-01',
    ]);
  });

  it('should not mutate the input list', () => {
    const items = [itemDated('2026-11-01'), itemDated('2026-12-05')];

    publishedMedia(items, new Date(2026, 11, 11));

    expect(items.map((item) => item.publishedOn)).toEqual(['2026-11-01', '2026-12-05']);
  });
});
