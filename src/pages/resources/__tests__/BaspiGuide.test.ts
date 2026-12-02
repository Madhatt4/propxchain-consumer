import { describe, it, expect } from 'vitest';

import { getPublishedArticle } from '../resourcesMeta';
import { resourcePages } from '../../../../scripts/prerender-resources.mjs';

const ROUTE = 'resources/industry-and-reform/baspi-explained';

describe('BASPI guide search snippet', () => {
  const page = resourcePages.find((p) => p.route === ROUTE);
  const article = getPublishedArticle('industry-and-reform', 'baspi-explained');

  it('should give the prerender and the React page the same title', () => {
    expect(page?.route).toBe(ROUTE);
    expect(article?.slug).toBe('baspi-explained');
    expect(page?.title).toBe(article?.documentTitle);
  });

  it('should spell out what BASPI stands for in the title', () => {
    expect(page?.title).toMatch(/^BASPI/);
    expect(page?.title).toContain('Property Information Form');
  });

  it('should mention the TA6 in the description so TA6 searchers see the link', () => {
    expect(page?.description).toContain('TA6');
  });
});
