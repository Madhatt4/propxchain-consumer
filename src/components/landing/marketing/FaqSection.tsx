// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { Link } from 'react-router-dom';

import { FREE_REPORT_PATH, IS_REGISTRATION_OPEN } from '@/config/registration';
import { trackCtaClick } from '@/lib/analytics';

import { landingFaqItems } from './faq';

export function FaqSection(): JSX.Element {
  const items = landingFaqItems();

  return (
    <section id="faq" className="section-pad" data-screen-label="FAQ">
      <div className="wrap" style={{ maxWidth: '54rem' }}>
        <div className="text-center">
          <span className="eyebrow center">Questions</span>
          <h2 className="h-sec">
            Buying and selling with PropXchain: <span className="key">common questions</span>
          </h2>
        </div>

        <div className="flex flex-col gap-2.5 mt-10">
          {items.map((item, index) => (
            <details key={item.q} className="card px-faq" open={index === 0}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>

        <p className="text-center mt-6" style={{ color: 'var(--fg-2)' }}>
          More answers on the{' '}
          <Link to="/faq" style={{ color: 'var(--t)', textDecoration: 'underline' }}>
            full FAQ page
          </Link>
          .
        </p>

        <div
          className="card text-center"
          style={{ marginTop: '4rem', padding: '3rem 1.5rem', background: 'var(--t)', color: 'var(--t-ink)' }}
        >
          <h2 className="font-display" style={{ fontWeight: 700, fontSize: 'clamp(1.7rem, 3.4vw, 2.6rem)', margin: 0 }}>
            Take control of your sale or purchase. The app is free.
          </h2>
          <p style={{ margin: '0.75rem 0 1.75rem', opacity: 0.9 }}>
            You pay only for the searches and checks you order, such as £7 for the official HM Land Registry title.
          </p>
          {IS_REGISTRATION_OPEN ? (
            <Link
              to="/register"
              className="px-cta-invert"
              onClick={() => trackCtaClick('faq', 'create_account')}
            >
              Create your free account
            </Link>
          ) : (
            <Link to={FREE_REPORT_PATH} className="px-cta-invert">
              Check a property free
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
