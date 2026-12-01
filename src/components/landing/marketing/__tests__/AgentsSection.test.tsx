import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const noop = (): void => {};

async function loadWithMaintenance(maintenance: string): Promise<typeof import('../AgentsSection')> {
  vi.resetModules();
  vi.stubEnv('VITE_MAINTENANCE_MODE', maintenance);
  return import('../AgentsSection');
}

describe('AgentsSection', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('should list every CRM feature group in the agent portal card', async () => {
    const { AgentsSection } = await loadWithMaintenance('false');
    const { AGENT_CRM_GROUPS } = await import('../data');
    const { container } = render(
      <MemoryRouter>
        <AgentsSection onScrollTo={noop} />
      </MemoryRouter>,
    );

    const section = container.querySelector<HTMLElement>('section#agents');
    expect(section).not.toBeNull();
    const card = within(section as HTMLElement);
    for (const group of AGENT_CRM_GROUPS) {
      expect(card.getByText(group.heading)).toBeInTheDocument();
    }
    expect(AGENT_CRM_GROUPS).toHaveLength(6);
  });

  it('should say the CRM is free and name the systems an agency can import from', async () => {
    const { AgentsSection } = await loadWithMaintenance('false');
    render(
      <MemoryRouter>
        <AgentsSection onScrollTo={noop} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Free to the agency. No licence fee and no subscription.')).toBeInTheDocument();
    expect(screen.getByText(/from Loop, Jupix, Reapit or any other system by CSV/)).toBeInTheDocument();
  });

  it('should offer agency sign-up when registration is open', async () => {
    const { AgentsSection } = await loadWithMaintenance('false');
    render(
      <MemoryRouter>
        <AgentsSection onScrollTo={noop} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Create your agency account' })).toHaveAttribute(
      'href',
      '/register/estate-agent',
    );
    expect(screen.getByRole('link', { name: 'Partner with PropXchain' })).toHaveAttribute('href', '/partners');
  });

  it('should offer only the partner route when registration is closed', async () => {
    const { AgentsSection } = await loadWithMaintenance('true');
    render(
      <MemoryRouter>
        <AgentsSection onScrollTo={noop} />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('link', { name: 'Create your agency account' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Partner with PropXchain' })).toHaveAttribute('href', '/partners');
  });
});
