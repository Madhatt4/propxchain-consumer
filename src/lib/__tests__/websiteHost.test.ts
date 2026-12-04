import { describe, it, expect } from 'vitest';

import { isHttpUrl, normalizeWebsiteHost } from '../websiteHost';

describe('normalizeWebsiteHost', () => {
  it('should reduce a typed address to its bare host without www', () => {
    expect(normalizeWebsiteHost('https://www.SmithAndCo.co.uk/properties?x=1')).toBe('smithandco.co.uk');
    expect(normalizeWebsiteHost('www.smithandco.co.uk')).toBe('smithandco.co.uk');
    expect(normalizeWebsiteHost('  lettings.smith.co.uk/  ')).toBe('lettings.smith.co.uk');
  });

  it('should return null for an empty entry', () => {
    expect(normalizeWebsiteHost('   ')).toBeNull();
  });

  it('should refuse an IP address, localhost, a non-web scheme or nonsense', () => {
    for (const input of ['192.168.1.1', 'localhost', 'ftp://smith.co.uk', 'not a website', 'http://smith']) {
      expect(normalizeWebsiteHost(input)).toBeNull();
    }
  });
});

describe('isHttpUrl', () => {
  it('should accept web links and refuse anything else', () => {
    expect(isHttpUrl('https://smith.co.uk/p/1')).toBe(true);
    expect(isHttpUrl('http://smith.co.uk')).toBe(true);
    expect(isHttpUrl('smith.co.uk')).toBe(false);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
  });
});
