// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactNode } from 'react';
import type { DealMemorandum, MemorandumConveyancer, MemorandumParty, MemorandumSignature } from '@/services/memorandum.service';
import { FUNDING, longDay, POSITION, pounds, tenureLine, TO_BE_CONFIRMED } from './memorandumWords';

const ROW = 'grid gap-x-5 gap-y-0.5 border-b border-stone-200 py-2.5 sm:grid-cols-[12rem_minmax(0,1fr)] print:grid-cols-[12rem_minmax(0,1fr)]';

function Row({ term, children }: { term: string; children: ReactNode }): JSX.Element {
  return (
    <div className={ROW}>
      <dt className="text-stone-600">{term}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
    </div>
  );
}

function Known({ value }: { value: string | null | undefined }): JSX.Element {
  return value ? <span className="whitespace-pre-wrap">{value}</span> : <span className="font-semibold text-amber-800">{TO_BE_CONFIRMED}</span>;
}

function Section({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <section className="mt-6 break-inside-avoid">
      <h2 className="font-['Fraunces'] text-lg font-semibold">{title}</h2>
      <dl>{children}</dl>
    </section>
  );
}

function PartyRows({ parties, hasAgency }: { parties: MemorandumParty[]; hasAgency: boolean }): JSX.Element {
  const keptFrom = `Given to the conveyancers${hasAgency ? ' and the estate agent' : ''} only`;
  return (
    <>
      {parties.map((party) => (
        <div key={party.name}>
          <Row term="Full name">{party.name}</Row>
          <Row term="Current address"><Known value={party.address ?? (party.isWithheld ? keptFrom : null)} /></Row>
          <Row term="Phone and email"><Known value={party.isWithheld ? keptFrom : [party.phone, party.email].filter(Boolean).join(', ')} /></Row>
        </div>
      ))}
    </>
  );
}

function conveyancerLine(conveyancer: MemorandumConveyancer | null): string | null {
  return conveyancer ? [conveyancer.person, conveyancer.firm, conveyancer.phone, conveyancer.email].filter(Boolean).join(', ') : null;
}

function SignatureLine({ role, signature }: { role: 'Seller' | 'Buyer'; signature: MemorandumSignature | undefined }): JSX.Element {
  return (
    <div>
      <p className="font-semibold">{role}</p>
      <p className="flex min-h-12 items-end border-b-2 border-stone-900 pb-1 font-['Fraunces'] text-xl italic text-sky-900">{signature?.name}</p>
      <p className="mt-1 text-sm text-stone-600">{signature ? `Signed on PropXchain, ${longDay(signature.signedAt)}` : 'Not signed yet'}</p>
    </div>
  );
}

function standing({ version, issuedAt }: DealMemorandum): string {
  return version !== null && issuedAt ? `Version ${version}, ${longDay(issuedAt)}` : 'Draft, not sent yet';
}

export function MemorandumPaper({ memorandum }: { memorandum: DealMemorandum }): JSX.Element | null {
  const { content, signatures, isOnLedger, version } = memorandum;
  if (!content) return null;
  const { property, agency } = content;
  const signedBy = (role: 'seller' | 'buyer'): MemorandumSignature | undefined => signatures.find((signature) => signature.role === role);
  return (
    <article aria-label="Memorandum of sale" className="rounded bg-white p-5 font-['DM_Sans'] text-base text-stone-900 shadow-md sm:p-10 print:p-0 print:shadow-none">
      <header className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-b-2 border-stone-900 pb-4">
        <div>
          <h1 className="font-['Fraunces'] text-2xl font-semibold">Memorandum of sale</h1>
          <p className="mt-1 font-bold">Subject to contract</p>
        </div>
        <p>{agency && <span className="block">{agency.name}</span>}{standing(memorandum)}</p>
      </header>
      <Section title="The property">
        <Row term="Address"><Known value={property.address} /></Row>
        <Row term="Title number"><Known value={property.titleNumber} /></Row>
        <Row term="Tenure">{tenureLine(property)}</Row>
        <Row term="Energy rating"><Known value={property.epc} /></Row>
      </Section>
      <Section title="What’s agreed">
        <Row term="Price">{pounds(content.price)}</Row>
        <Row term="Deposit on exchange"><Known value={content.deposit === null ? null : pounds(content.deposit)} /></Row>
        <Row term="Included in the sale"><Known value={content.notes ?? (version === null ? null : 'Nothing added')} /></Row>
        <Row term="Special conditions or extra payments"><Known value={content.conditions ?? (version === null ? null : 'None')} /></Row>
        <Row term="Target exchange"><Known value={content.targetExchange && longDay(content.targetExchange)} /></Row>
        <Row term="Target completion"><Known value={content.targetCompletion && longDay(content.targetCompletion)} /></Row>
      </Section>
      <Section title={content.sellers.length > 1 ? 'The sellers' : 'The seller'}>
        <PartyRows parties={content.sellers} hasAgency={agency !== null} />
        <Row term="Buying another home?"><Known value={content.sellerIsBuying === null ? null : content.sellerIsBuying ? 'Yes' : 'No'} /></Row>
        <Row term="Conveyancer"><Known value={conveyancerLine(content.sellerConveyancer)} /></Row>
      </Section>
      <Section title={content.buyers.length > 1 ? 'The buyers' : 'The buyer'}>
        <PartyRows parties={content.buyers} hasAgency={agency !== null} />
        <Row term="How they’re paying"><Known value={FUNDING[content.funding ?? '']} /></Row>
        <Row term="Home to sell first?"><Known value={POSITION[content.position ?? '']} /></Row>
        <Row term="Conveyancer"><Known value={conveyancerLine(content.buyerConveyancer)} /></Row>
      </Section>
      {agency && (
        <Section title="The estate agent">
          <Row term="Agency">{agency.name}</Row>
          <Row term="Contact"><Known value={[agency.negotiator, agency.email].filter(Boolean).join(', ')} /></Row>
        </Section>
      )}
      <div className="mt-8 grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        <SignatureLine role="Seller" signature={signedBy('seller')} />
        <SignatureLine role="Buyer" signature={signedBy('buyer')} />
      </div>
      <footer className="mt-6 space-y-1.5 text-sm text-stone-600">
        <p>This memorandum records what the seller and buyer have agreed. It is not a contract, and the sale remains subject to contract.</p>
        {version !== null && <p>{isOnLedger ? 'A fingerprint of this version is on the PropXchain ledger, to show it hasn’t been changed since.' : 'Its fingerprint is being put on the PropXchain ledger.'}</p>}
      </footer>
    </article>
  );
}
