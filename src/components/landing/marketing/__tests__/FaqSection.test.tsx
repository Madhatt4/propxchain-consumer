// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { FAQ_GROUPS } from '@/pages/marketing/faqData';

import { LANDING_FAQ_QUESTIONS, landingFaqItems } from '../faq';
import { FaqSection } from '../FaqSection';

describe('landing FAQ section', () => {
  it('should take every question and answer verbatim from the /faq data', () => {
    const all = FAQ_GROUPS.flatMap((group) => group.items);

    for (const item of landingFaqItems()) {
      expect(all).toContainEqual(item);
    }
    expect(landingFaqItems()).toHaveLength(LANDING_FAQ_QUESTIONS.length);
  });

  it('should render each question and link to the full FAQ page', () => {
    render(
      <MemoryRouter>
        <FaqSection />
      </MemoryRouter>,
    );

    for (const question of LANDING_FAQ_QUESTIONS) {
      expect(screen.getByText(question)).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'full FAQ page' })).toHaveAttribute('href', '/faq');
  });
});
