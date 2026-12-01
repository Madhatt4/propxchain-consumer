import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, it, expect } from 'vitest';

import { NAV_LINKS } from '../data';

describe('landing page without a pricing section', () => {
  it('should not offer a Pricing link in the landing nav', () => {
    expect(NAV_LINKS.map((link) => link.id)).not.toContain('pricing');
  });

  it('should not render a pricing section on the landing page', () => {
    const landing = readFileSync(resolve(__dirname, '../../../../pages/landing/LandingPage.tsx'), 'utf-8');

    expect(landing).not.toMatch(/PricingSection/);
    expect(landing).not.toMatch(/id="pricing"/);
  });
});
