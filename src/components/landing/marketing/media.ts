// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

export type MediaKind = 'Article' | 'Podcast' | 'Report';

export interface MediaItem {
  outlet: string;
  kind: MediaKind;
  title: string;
  href: string;
  publishedOn: string;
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
    outlet: 'Smart Property Data 2026',
    kind: 'Report',
    title: 'CLC, OPDA and Raidiam report quoting our founder',
    href: 'https://clc-uk.org/wp-content/uploads/2026/11/Smart-Property-Data-2026-Final-for-publication.pdf',
    publishedOn: '2026-11-23',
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
