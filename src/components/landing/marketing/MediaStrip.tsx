// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { MEDIA_ITEMS, publishedMedia } from './media';

export function MediaStrip(): JSX.Element | null {
  const items = publishedMedia(MEDIA_ITEMS, new Date());

  if (items.length === 0) {
    return null;
  }

  return (
    <section id="media" className="px-media divider-top" data-screen-label="Media">
      <div className="wrap">
        <div className="reveal">
          <span className="eyebrow center">As featured in</span>
        </div>

        <ul className="px-media-list reveal">
          {items.map((item) => (
            <li key={item.href}>
              <a
                className="card px-media-card"
                href={item.href}
                target="_blank"
                rel="noopener"
              >
                <span className="px-media-outlet">{item.outlet}</span>
                <span className="px-media-kind">{item.kind}</span>
                <span className="px-media-title">{item.title}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
