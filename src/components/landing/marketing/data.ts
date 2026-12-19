// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

/**
 * Content for the marketing landing page (glass redesign, option A).
 */

import type { LucideIcon } from 'lucide-react';
import {
  Bot,
  Building,
  Building2,
  ClipboardList,
  Eye,
  FileSignature,
  Home,
  KeyRound,
  Landmark,
  Link2,
  Lock,
  PenLine,
  Scale,
  Search,
  Users,
} from 'lucide-react';

/** In-page sections the nav links, in the header and the footer, scroll to. */
export const NAV_LINKS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'sellers', label: 'Sellers' },
  { id: 'buyers', label: 'Buyers' },
  { id: 'conveyancers', label: 'Conveyancers' },
  { id: 'developers', label: 'Developers' },
  { id: 'agents', label: 'Agents' },
];

export interface ProblemStat {
  /** Pre-formatted number; `sup` renders as a raised glyph (e.g. the "+" on 30%). */
  value: string;
  sup?: string;
  label: string;
  body: string;
}

export const PROBLEM_STATS: ProblemStat[] = [
  {
    value: '20–24',
    label: 'Weeks to complete',
    body: 'Most of that time is spent waiting — for solicitors to chase each other by post and email.',
  },
  {
    value: '30%',
    sup: '+',
    label: 'Of sales fall through',
    body: 'Deals collapse late — after thousands have already been spent on searches and legal work.',
  },
  {
    value: '£1.5–2.5k',
    label: 'Typical cost, per side',
    body: 'For a process that is largely the same paperwork, moved between the same desks.',
  },
];

export interface Step {
  icon: LucideIcon;
  num: string;
  title: string;
  body: string;
}

export const STEPS: Step[] = [
  {
    icon: Home,
    num: '01',
    title: 'List your property',
    body: 'Add the details once, or import the estate agent listing. Then hit the Title button to check who owns YOUR property — £7 for the official HM Land Registry record.',
  },
  {
    icon: ClipboardList,
    num: '02',
    title: 'Complete your forms',
    body: 'TA6 and TA10, done yourself with guidance. No gatekeeping, no jargon.',
  },
  {
    icon: Search,
    num: '03',
    title: 'Order your searches',
    body: 'Local, drainage and environmental — you pay, you receive, you’re in control. No "We are waiting for searches" excuses.',
  },
  {
    icon: Link2,
    num: '04',
    title: 'Track every milestone',
    body: 'Each step recorded on-chain, visible to everyone who needs to see it, in real time.',
  },
  {
    icon: FileSignature,
    num: '05',
    title: 'Exchange with confidence',
    body: 'Legally valid e-signature. (coming soon)',
  },
  {
    icon: KeyRound,
    num: '06',
    title: 'Complete and register',
    body: 'Filed directly with HM Land Registry through the Business Gateway. Keys in hand.',
  },
];

export interface AudienceCard {
  /** Section id the card scrolls to. */
  id: string;
  icon: LucideIcon;
  name: string;
  line: string;
  cta: string;
}

export const AUDIENCE_CARDS: AudienceCard[] = [
  { id: 'sellers', icon: Home, name: 'Sellers', line: 'Run your own sale. Save around £2,000.', cta: 'Take charge' },
  { id: 'buyers', icon: Eye, name: 'Buyers', line: 'Watch the transaction live. The app is free.', cta: 'See it live' },
  { id: 'conveyancers', icon: Scale, name: 'Conveyancers', line: 'Upfront information, ready for your case management system.', cta: 'Join the panel' },
  { id: 'developers', icon: Building2, name: 'Developers', line: 'Every plot tracked. Every completion hit.', cta: 'See the pipeline' },
  { id: 'agents', icon: Users, name: 'Estate agents', line: 'Sales progression without the phone calls.', cta: 'Partner up' },
];

export interface Feature {
  icon: LucideIcon;
  title: string;
  body: string;
  /** Highlighted (teal) card — the AI guide. */
  teal?: boolean;
}

export const FEATURES: Feature[] = [
  {
    icon: Link2,
    title: 'Recorded on the Internet Computer',
    body: 'Every milestone is written to the ICP blockchain — an immutable, shared source of truth.',
  },
  {
    icon: Lock,
    title: 'Only hashes go on-chain',
    body: 'Only SHA-256 hashes go on-chain, never the documents themselves. GDPR-compliant by design.',
  },
  {
    icon: PenLine,
    title: 'Legally valid exchange',
    body: 'This is done by your chosen Conveyancer, full legal weight for exchange of contracts in England & Wales.',
  },
  {
    icon: Landmark,
    title: 'Client funds with your conveyancer',
    body: 'Deposit and completion monies are handled by your chosen Conveyancer through their regulated client account, monitored at every step.',
  },
  {
    icon: Building,
    title: 'HM Land Registry integration',
    body: 'A direct connection to the Business Gateway. Hit the Title button when you list — £7 pulls the official record and names the registered owner.',
  },
  {
    icon: Bot,
    title: 'AI guide',
    body: 'Walks you through each step, so you always know what happens next.',
    teal: true,
  },
];

/** The MCP connector address customers paste into their assistant. */
export const MCP_CONNECTOR_URL = 'https://mcp.propxchain.com/mcp';

export interface Assistant {
  name: string;
  /**
   * `available` only once a real connection from that assistant has been proven
   * against the live connector. A pricing-style claim that isn't true yet is
   * exactly what the 17 Sep copy audit removed from this site.
   */
  status: 'available' | 'coming-soon' | 'developers';
  statusLabel: string;
  body: string;
  /** Show the connector address on this card. */
  showsAddress?: boolean;
  link?: { label: string; path: string };
}

export const ASSISTANTS: Assistant[] = [
  {
    name: 'Claude',
    status: 'available',
    statusLabel: 'Available now',
    body: 'Add a custom connector in Claude with this address, then approve it with your PropXchain email and a one-time code.',
    showsAddress: true,
  },
  {
    name: 'ChatGPT',
    status: 'coming-soon',
    statusLabel: 'Coming soon',
    body: 'We are testing PropXchain with ChatGPT custom connectors now.',
  },
  {
    name: 'Building your own agent?',
    status: 'developers',
    statusLabel: 'For developers',
    body: 'How sign-in works, what each of the 18 tools does, and the limits that apply.',
    link: { label: 'Read the developer guide', path: '/api' },
  },
];

export interface CrmGroup {
  heading: string;
  items: string;
}

export const AGENT_CRM_GROUPS: readonly CrmGroup[] = [
  {
    heading: 'Winning the instruction',
    items: 'Contacts with marketing consent · valuations won or lost with a reason · instruction, fee and agreement dates kept private to the agency · price log',
  },
  {
    heading: 'Marketing and buyers',
    items: 'Listings typed in or pulled from a Rightmove link · public listing page with material information · applicants · matches emailed in your name · viewing requests to an enquiries inbox',
  },
  {
    heading: 'Viewings and diary',
    items: 'Book and confirm viewings · feedback released to the seller when you choose · one diary for viewings, valuations and tasks',
  },
  {
    heading: 'Offers to completion',
    items: 'Offers log · seller told of every offer · memorandum of sale to all four parties in one step · fall-through cleared for the next buyer · stall line and chase log',
  },
  {
    heading: 'Team and messaging',
    items: 'Roles and reallocation · team notes on a property or contact · messages to everyone on a sale · emails to people not yet on PropXchain',
  },
  {
    heading: 'Moving across',
    items: 'CSV import from Loop, Jupix, Reapit or any other system · preview before it lands · duplicates caught · undo a whole import',
  },
];
