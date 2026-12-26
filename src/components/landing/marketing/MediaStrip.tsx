// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { isListenOrWatch, MEDIA_ITEMS, publishedMedia } from './media';

import type { MediaItem } from './media';

interface MediaGroupProps {
  heading: string;
  items: MediaItem[];
}

function MediaCard({ item }: { item: MediaItem }): JSX.Element {
  return (
    <a className="card px-media-card" href={item.href} target="_blank" rel="noopener">
      {item.thumbnail && (
        <img
          className="px-media-thumb"
          src={item.thumbnail.src}
          alt={item.thumbnail.alt}
          width={640}
          height={360}
          loading="lazy"
          decoding="async"
        />
      )}
      <span className="px-media-outlet">{item.outlet}</span>
      <span className="px-media-kind">{item.kind}</span>
      <span className="px-media-title">{item.title}</span>
    </a>
  );
}

function MediaGroup({ heading, items }: MediaGroupProps): JSX.Element | null {
  if (items.length === 0) {
    return null;
  }

  return (
    <div className="px-media-group">
      <span className="eyebrow center">{heading}</span>
      <ul className="px-media-list" aria-label={heading}>
        {items.map((item) => (
          <li key={item.href}>
            <MediaCard item={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MediaStrip(): JSX.Element | null {
  const items = publishedMedia(MEDIA_ITEMS, new Date());

  if (items.length === 0) {
    return null;
  }

  return (
    <section id="media" className="px-media" data-screen-label="Media">
      <div className="wrap">
        <MediaGroup heading="As featured in" items={items.filter((item) => !isListenOrWatch(item))} />
        <MediaGroup heading="Podcasts" items={items.filter(isListenOrWatch)} />
      </div>
    </section>
  );
}
