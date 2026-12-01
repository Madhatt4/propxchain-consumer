// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { IS_REGISTRATION_OPEN } from '@/config/registration';

import { AudienceSection, type AudienceCta } from './AudienceSection';
import { AGENT_CRM_GROUPS } from './data';

interface AgentsSectionProps {
  onScrollTo: (id: string) => void;
}

const AGENT_POINTS: string[] = [
  'Free to the agency. No licence fee and no subscription.',
  'Bring your contacts, applicants and properties across from Loop, Jupix, Reapit or any other system by CSV, and undo the import if it goes wrong.',
  'Every offer reaches the seller, and the memorandum of sale goes to seller, buyer and both conveyancers in one step.',
  '"Requires attention" on each listing shows which sale to chase first.',
  'Instruction, offer accepted, memorandum and fall-through are hashed on-chain. No personal data goes on chain.',
];

function AgentsSide(): JSX.Element {
  return (
    <div className="card" style={{ padding: '1.75rem' }}>
      <div
        style={{
          fontFamily: "'DM Mono', monospace",
          textTransform: 'uppercase',
          fontSize: '0.65rem',
          letterSpacing: '0.1em',
          color: 'var(--fg-3)',
          marginBottom: '1rem',
        }}
      >
        In the agent portal
      </div>
      <dl className="flex flex-col gap-3" style={{ margin: 0 }}>
        {AGENT_CRM_GROUPS.map((group) => (
          <div key={group.heading} style={{ borderTop: '1px solid var(--card-border)', paddingTop: '0.75rem' }}>
            <dt style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--t)' }}>{group.heading}</dt>
            <dd style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', lineHeight: 1.55, color: 'var(--fg-2)' }}>
              {group.items}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function AgentsSection({ onScrollTo }: AgentsSectionProps): JSX.Element {
  const ctas: AudienceCta[] = IS_REGISTRATION_OPEN
    ? [
        { label: 'Create your agency account', variant: 'primary', to: '/register/estate-agent' },
        { label: 'Partner with PropXchain', variant: 'ghost', to: '/partners' },
      ]
    : [{ label: 'Partner with PropXchain', variant: 'primary', to: '/partners' }];

  return (
    <AudienceSection
      id="agents"
      background="ink2"
      eyebrow="🏡 For estate agents"
      titleLead="A full agency CRM."
      titleKey="Free."
      lead="Valuations, listings, applicants, viewings, offers and the memorandum of sale in one place. When an offer is accepted the sale carries on in the same record, so what you type once flows to the transaction, the pack and the conveyancer's brief."
      points={AGENT_POINTS}
      ctas={ctas}
      side={<AgentsSide />}
      onScrollTo={onScrollTo}
    />
  );
}
