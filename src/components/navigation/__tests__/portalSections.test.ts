// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect } from 'vitest';
import { COMMON_SECTIONS, portalKindsFor, sectionsFor } from '../portalSections';

const labels = (sections: ReadonlyArray<{ label: string }>): string[] => sections.map((s) => s.label);

describe('portalKindsFor', () => {
  it('should give a plain seller or buyer no professional extras', () => {
    expect(portalKindsFor([], 'seller')).toEqual([]);
    expect(portalKindsFor(['consumer'], 'buyer')).toEqual([]);
  });

  it('should read an agent from their organisation', () => {
    expect(portalKindsFor(['agent'])).toEqual(['agent']);
  });

  it('should read a professional from the sign-up role before an organisation exists', () => {
    expect(portalKindsFor([], 'agent')).toEqual(['agent']);
    expect(portalKindsFor([], 'developer')).toEqual(['developer']);
    expect(portalKindsFor([], 'solicitor')).toEqual(['conveyancer']);
  });

  it('should treat a solicitor firm as a conveyancer', () => {
    expect(portalKindsFor(['solicitor_firm'])).toEqual(['conveyancer']);
  });

  it('should not repeat a kind held both ways, and keep a fixed order', () => {
    expect(portalKindsFor(['developer', 'agent'], 'agent')).toEqual(['agent', 'developer']);
  });
});

describe('sectionsFor', () => {
  it('should give a professional the common sections first, with their deals called Transactions', () => {
    expect(labels(sectionsFor(['agent'])).slice(0, COMMON_SECTIONS.length)).toEqual(labels(COMMON_SECTIONS));
    expect(labels(sectionsFor(['developer']))[0]).toBe('Transactions');
  });

  it('should give a conveyancer only the conveyancer menu, Dashboard first, with none of the user items', () => {
    const menu = sectionsFor(['conveyancer']);
    expect(menu[0]).toEqual({ label: 'Dashboard', to: '/pro/conveyancer', end: true });
    expect(labels(menu)).toEqual(['Dashboard', 'Matters', 'Clients', 'Diary', 'Quotes', 'Invites', 'Team']);
  });

  it('should call a customer\'s deals Dashboard and keep the rest of the menu the same', () => {
    const customer = sectionsFor([]);

    expect(customer[0]).toEqual({ label: 'Dashboard', to: '/dashboard', end: true });
    expect(labels(customer).slice(1)).toEqual(labels(COMMON_SECTIONS).slice(1));
  });

  it('should add Listings and Pipeline for an agent', () => {
    expect(labels(sectionsFor(['agent'])).slice(COMMON_SECTIONS.length)).toEqual(['Listings', 'Pipeline']);
  });

  it('should add Sites for a developer', () => {
    expect(labels(sectionsFor(['developer'])).slice(COMMON_SECTIONS.length)).toEqual(['Sites']);
  });

  it('should add Matters, Clients, Diary, Quotes, Invites and Team for a conveyancer, under the conveyancer workspace', () => {
    const extras = sectionsFor(['conveyancer']).slice(1);
    expect(extras.map((s) => [s.label, s.to])).toEqual([
      ['Matters', '/pro/conveyancer/matters'],
      ['Clients', '/pro/conveyancer/clients'],
      ['Diary', '/pro/conveyancer/diary'],
      ['Quotes', '/pro/conveyancer/quotes'],
      ['Invites', '/pro/conveyancer/invites'],
      ['Team', '/pro/conveyancer/team'],
    ]);
  });

  it('should match Dashboard exactly so it stays unlit on the other conveyancer pages, and light Matters on a matter page', () => {
    const extras = sectionsFor(['conveyancer']);
    expect(extras.find((s) => s.label === 'Dashboard')?.end).toBe(true);
    expect(extras.slice(1).every((s) => !s.end)).toBe(true);
  });

  it('should link each extra to its existing page', () => {
    const byLabel = Object.fromEntries(sectionsFor(['agent', 'developer']).map((s) => [s.label, s.to]));
    expect(byLabel).toMatchObject({
      Listings: '/pro/estate-agent/listings',
      Pipeline: '/pro/estate-agent/pipeline',
      Sites: '/pro/builder',
    });
  });
});
