// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

export type MediaKind = 'Article' | 'Podcast' | 'Report' | 'Video';

export interface MediaThumbnail {
  src: string;
  alt: string;
}

export interface MediaItem {
  outlet: string;
  kind: MediaKind;
  title: string;
  href: string;
  publishedOn: string;
  thumbnail?: MediaThumbnail;
}

export const MEDIA_ITEMS: MediaItem[] = [
  {
    outlet: "Today's Conveyancer",
    kind: 'Article',
    title: '"Not known": the TA6\'s favourite hiding place',
    href: 'https://todaysconveyancer.co.uk/not-known-ta6s-favourite-hidingplace/',
    publishedOn: '2026-12-17',
  },
  {
    outlet: 'Pathmonk',
    kind: 'Video',
    title: 'Marc Hatton on PropXchain: Putting Home Sellers in Control with AI',
    href: 'https://www.youtube.com/watch?t=20&v=u-7P9v6f23s',
    publishedOn: '2026-12-03',
    thumbnail: {
      src: '/images/media-pathmonk-marc-hatton.webp',
      alt: 'Marc Hatton, Director of PropXchain, interviewed by Pathmonk',
    },
  },
  {
    outlet: 'Smart Property Data 2026',
    kind: 'Report',
    title: 'CLC, OPDA and Raidiam report quoting our founder',
    href: 'https://clc-uk.org/wp-content/uploads/2026/11/Smart-Property-Data-2026-Final-for-publication.pdf',
    publishedOn: '2026-11-23',
  },
  {
    outlet: "Today's Conveyancer",
    kind: 'Article',
    title: "Hackathon 'proves home-moving data can be shared securely in real-time'",
    href: 'https://todaysconveyancer.co.uk/hackathons-proves-home-moving-data-can-shared-securely-real-time/',
    publishedOn: '2026-06-16',
  },
  {
    outlet: 'The Intermediary',
    kind: 'Article',
    title: 'OPDA collaborates with proptech firms to test seamless data sharing',
    href: 'https://theintermediary.co.uk/2026/06/opda-collaborates-with-proptech-firms-to-test-seamless-data-sharing/',
    publishedOn: '2026-06-11',
  },
  {
    outlet: 'IFA Magazine',
    kind: 'Article',
    title: 'Property data breakthrough could speed up homebuying process',
    href: 'https://ifamagazine.com/property-data-sharing-project-aims-to-speed-up/',
    publishedOn: '2026-06-11',
  },
];

function toCalendarDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function publishedMedia(items: MediaItem[], today: Date): MediaItem[] {
  const todayIso = toCalendarDate(today);
  return items
    .filter((item) => item.publishedOn <= todayIso)
    .sort((a, b) => b.publishedOn.localeCompare(a.publishedOn));
}

const LISTEN_AND_WATCH_KINDS: ReadonlySet<MediaKind> = new Set(['Podcast', 'Video']);

export function isListenOrWatch(item: MediaItem): boolean {
  return LISTEN_AND_WATCH_KINDS.has(item.kind);
}
