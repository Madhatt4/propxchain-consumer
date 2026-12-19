// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

/**
 * Landing hero (glass redesign, option A). Full-viewport, centred layout with a
 * glass nav, the London drone loop under a shade that fades into the page
 * ground, an address check in a glass card and an animated milestone chain.
 */

import { type MouseEvent } from 'react';
import { Link } from 'react-router-dom';

import { FREE_REPORT_PATH, IS_REGISTRATION_OPEN } from '@/config/registration';
import { trackCtaClick } from '@/lib/analytics';
import { liveCategories } from '@/pages/resources/resourcesMeta';

import { HeroAddressCheck } from './HeroAddressCheck';
import { MarketingNav } from './MarketingNav';
import { useAmbientVideo } from './hooks/useAmbientVideo';
import { useMilestoneChain } from './hooks/useMilestoneChain';

interface Milestone {
  label: string;
  /** Glyph shown while the node is still pending. */
  pending: string;
}

const MILESTONES: Milestone[] = [
  { label: 'Listed', pending: '·' },
  { label: 'Forms done', pending: '·' },
  { label: 'Searches in', pending: '·' },
  { label: 'Enquiries', pending: '·' },
  { label: 'Exchange', pending: '⧗' },
  { label: 'Complete', pending: '·' },
];

interface HeroSectionProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onScrollTo: (id: string) => void;
}

export function HeroSection({ isDark, onToggleTheme, onScrollTo }: HeroSectionProps): JSX.Element {
  const activeIndex = useMilestoneChain();
  const heroVideoRef = useAmbientVideo();

  const scroll = (id: string) => (e: MouseEvent) => {
    e.preventDefault();
    onScrollTo(id);
  };

  // Naming the live pillars keeps the promise the size of the library: the
  // registry is the only place that knows which categories have real articles,
  // so a pillar going live or dark rewords this line rather than stranding it.
  // The teal fill spans the six nodes: node centres sit at 8.3% and 91.7%, an
  // 83.4% run, so each completed step advances the line by a fifth of it.
  const helpTopics = liveCategories()
    .map((c) => c.name)
    .join(', ');

  const lineWidth = `${(Math.min(activeIndex, 5) / 5) * 83.4}%`;

  return (
    <section
      className="relative w-full flex flex-col overflow-hidden"
      style={{
        minHeight: '100vh',
      }}
      data-screen-label="Hero"
    >
      {/* Ambient drone loop over London housing behind the copy. Purely
          decorative, so it is hidden from assistive tech and carries no audio.
          One render serves both themes, under a shade that fades into the page
          ground, so nothing remounts on a toggle.
          Playback starts from `useAmbientVideo` rather than `autoPlay`, which
          would ignore prefers-reduced-motion; with that preference on, the
          poster stays up. The last shot crossfades into the first, so `loop`
          repeats with no visible cut. Phones get a 540x960 portrait crop of
          the same loop (1.8 MB rather than 3.5–4.6 MB, and the part of the frame a
          tall screen shows); if any source fails to decode, the hook moves on
          to the next one. */}
      <video
        ref={heroVideoRef}
        className="px-hero-loop absolute inset-0 h-full w-full object-cover"
        poster="/images/hero-london-drone-v2-poster.webp"
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        tabIndex={-1}
      >
        <source
          src="/videos/hero-london-drone-v2-mobile.mp4"
          type="video/mp4"
          media="(max-width: 767px)"
        />
        <source src="/videos/hero-london-drone-v2.webm" type="video/webm" />
        <source src="/videos/hero-london-drone-v2.mp4" type="video/mp4" />
      </video>
      <div className="px-hero-shade absolute inset-0" />

      <div className="relative z-10 flex-1 flex flex-col px-6 md:px-14 pt-6">
        <MarketingNav isDark={isDark} onToggleTheme={onToggleTheme} onScrollTo={onScrollTo} />

        <div className="px-hero-copy flex-1 flex flex-col items-center justify-center text-center py-10">
          <span className="px-hero-eyebrow px-up" style={{ marginBottom: '1.5rem', animationDelay: '300ms' }}>
            Your property. Your transaction. Your control.
          </span>

          <h1
            className="px-hero-title font-display px-up"
            style={{
              fontWeight: 800,
              fontSize: 'clamp(2.5rem, 6vw, 5.25rem)',
              lineHeight: 1.02,
              margin: '0 0 1.4rem',
              maxWidth: '62rem',
              animationDelay: '100ms',
            }}
          >
            Take control of your <em>property transaction.</em>
          </h1>

          <p
            className="px-hero-lead px-up"
            style={{
              fontSize: '1.15rem',
              maxWidth: '40rem',
              lineHeight: 1.6,
              margin: '0 0 2rem',
              animationDelay: '500ms',
            }}
          >
            A free app that puts you in control of your sale or purchase and keeps every step transparent.
            Sellers, buyers, conveyancers, developers and agents on one transaction and one ledger, across
            England and Wales. Searches and checks are priced when you order them, and your conveyancer quotes
            you directly.
          </p>

          <HeroAddressCheck />

          <div
            className="flex flex-wrap gap-4 justify-center px-up"
            style={{ animationDelay: '800ms' }}
          >
            {/* Once sign-ups are open the account becomes the ask. The free
                report needs no button of its own here: the address box above
                is the report. "Find your role" gives up its slot rather than
                run four buttons across the hero; the nav still links every
                audience section. */}
            {IS_REGISTRATION_OPEN ? (
              <Link
                to="/register"
                className="btn-primary px-8 py-3.5"
                onClick={() => trackCtaClick('hero', 'create_account')}
              >
                Create your free account
              </Link>
            ) : (
              <>
                <Link to={FREE_REPORT_PATH} className="btn-primary px-8 py-3.5">
                  Get your free Home Mover Report
                </Link>
                <a
                  href="#audiences"
                  onClick={scroll('audiences')}
                  className="btn-ghost px-8 py-3.5"
                  style={{ borderColor: 'var(--t-30)' }}
                >
                  Find your role
                </a>
              </>
            )}
            {/* The one hero CTA that leaves the page, so it routes rather than
                scrolling to an in-page section. */}
            <Link
              to="/resources"
              className="btn-ghost px-8 py-3.5"
              style={{ borderColor: 'var(--t-30)' }}
            >
              Help &amp; Support
            </Link>
          </div>

          <p
            className="px-hero-lead px-up"
            style={{ fontSize: '0.85rem', margin: '1.1rem 0 0', maxWidth: '36rem', lineHeight: 1.6, animationDelay: '900ms' }}
          >
            Plain-English guides for every stage of your move: {helpTopics}.
          </p>

          <div className="px-chain card px-up w-full" style={{ maxWidth: 1000, marginTop: '2.5rem', padding: '1rem 0.5rem', animationDelay: '1100ms' }}>
            <div className="px-chain-grid">
              <div className="px-chain-track" />
              <div className="px-chain-fill" style={{ width: lineWidth }} />
              {MILESTONES.map((ms, i) => {
                const done = i < activeIndex;
                const active = i === activeIndex;
                const state = done ? ' is-done' : active ? ' is-active' : '';
                const glyph = done ? '✓' : active ? '●' : ms.pending;
                return (
                  <div key={ms.label} className="relative flex flex-col items-center gap-2.5">
                    <span className={`px-node${state}`}>{glyph}</span>
                    <span className={`px-node-label${state}`}>{ms.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}
