// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

/**
 * "Know the property" — the homepage's pointer to the free property check.
 * The check itself lives at /property-check, where it needs no email and
 * Google can index it. This card used to hold a name-and-email form in front
 * of the same report, which gated the one thing a visitor would come for. The
 * section keeps the id `report` because the hero, pricing card and the
 * pre-launch capture path all scroll here.
 *
 * The narrated seller promo video stays in the card. It is a repo asset
 * (`/videos/propxchain-seller-promo-v2.mp4`) with a poster frame and
 * `preload="none"` so it costs nothing until played. It is rendered from an
 * HTML timeline outside this repo (propxchain-media/seller-promo). Each re-cut
 * ships under a new versioned filename so browser caches never serve the old
 * cut.
 */

import { Link } from 'react-router-dom';

export function FreeReportSection(): JSX.Element {
  return (
    <section id="report" className="section-pad" data-screen-label="Free report">
      <div className="wrap sec-inner">
        <div className="liquid-glass flex flex-wrap items-center gap-10 px-6 py-12 md:px-14">
          <div style={{ flex: '1 1 24rem' }}>
            <span className="eyebrow">Free property check</span>
            <h2 className="h-sec">
              Know the property <span className="key">before you commit.</span>
            </h2>
            <p className="lead" style={{ marginTop: '1.1rem' }}>
              Flood risk, planning history, sold prices, energy rating and heritage status for any address
              in England. Pulled live from official sources, free, in seconds. No sign-up needed.
            </p>
            <Link to="/property-check" className="btn-primary px-10 py-4 text-base font-semibold min-h-14 items-center mt-7">
              Check a property free
            </Link>
          </div>

          <div style={{ flex: '1 1 26rem' }}>
            <div className="rounded-xl overflow-hidden shadow-xl">
              <video
                className="w-full block aspect-video bg-black"
                controls
                preload="none"
                playsInline
                poster="/videos/propxchain-seller-promo-v2-poster.jpg"
              >
                <source src="/videos/propxchain-seller-promo-v2.mp4" type="video/mp4" />
                Your browser does not support the video tag.
              </video>
            </div>
            <p className="text-sm mt-3 text-center" style={{ color: 'var(--fg-2)' }}>
              Watch the 52-second tour. Selling? Fill in your details, pull your title, answer the TA forms and
              invite everyone with one code.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
