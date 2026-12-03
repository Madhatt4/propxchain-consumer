import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import CollapsibleProviderCard from '../CollapsibleProviderCard';

function renderCard(logoImage?: { light: string; dark?: string }): void {
  render(
    <CollapsibleProviderCard
      logo="TM"
      logoImage={logoImage}
      name="tmGroup"
      tagline="Searches"
      turnaround="5 days"
      fromPricePence={0}
    >
      <p>body</p>
    </CollapsibleProviderCard>,
  );
}

describe('CollapsibleProviderCard logo', () => {
  it('should show the initials when the provider has no logo image', () => {
    renderCard();

    expect(screen.getByText('TM')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('should show the logo image instead of the initials when one is given', () => {
    renderCard({ light: '/tm-light.png' });

    expect(screen.queryByText('TM')).toBeNull();
    const logo = screen.getByRole('img', { name: 'tmGroup logo' });
    expect(logo.getAttribute('src')).toBe('/tm-light.png');
  });

  it('should render a separate dark-theme logo that only shows in dark mode', () => {
    renderCard({ light: '/tm-light.png', dark: '/tm-dark.png' });

    const [light, dark] = screen.getAllByRole('img', { name: 'tmGroup logo' });
    expect(light.className).toContain('dark:hidden');
    expect(dark.getAttribute('src')).toBe('/tm-dark.png');
    expect(dark.className).toContain('hidden');
    expect(dark.className).toContain('dark:block');
  });
});
