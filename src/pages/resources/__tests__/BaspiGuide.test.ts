import { describe, it, expect } from 'vitest';

import { getPublishedArticle } from '../resourcesMeta';
import { resourcePages } from '../../../../scripts/prerender-resources.mjs';

const ROUTE = 'resources/industry-and-reform/baspi-explained';
const GOOGLE_TITLE_LIMIT = 70;
const GOOGLE_DESCRIPTION_LIMIT = 160;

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

  it('should keep the title and description short enough for Google not to cut them', () => {
    const titleWithoutBrand = (page?.title ?? '').replace(' · PropXchain', '');
    expect(titleWithoutBrand.length).toBeLessThanOrEqual(GOOGLE_TITLE_LIMIT);
    expect((page?.description ?? '').length).toBeLessThanOrEqual(GOOGLE_DESCRIPTION_LIMIT);
  });

  it('should mention the TA6 in the description so TA6 searchers see the link', () => {
    expect(page?.description).toContain('TA6');
  });
});
