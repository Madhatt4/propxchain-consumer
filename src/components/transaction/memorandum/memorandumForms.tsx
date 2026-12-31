// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { MemorandumContent, MemorandumTerms, OwnDetails } from '@/services/memorandum.service';
import { HEADING, INPUT, LABEL, LINK, PRIMARY, PROBLEM } from './memorandumStyles';
import { FUNDING, POSITION, readPounds } from './memorandumWords';

export interface PropertyFacts {
  tenure: string | null;
  leaseYears: number | null;
  epc: string | null;
}

const PHONE = /^[0-9+() -]{6,40}$/;
const LINK_LIKE = /[<>]|https?:|www\./i;

interface FormShellProps {
  title: string;
  intro: string;
  problem: string | null;
  isBusy: boolean;
  submitLabel: string;
  onSubmit: () => void;
  onCancel?: () => void;
  cancelLabel?: string;
  children: ReactNode;
}

function FormShell({ title, intro, problem, isBusy, submitLabel, onSubmit, onCancel, cancelLabel = 'Cancel', children }: FormShellProps): JSX.Element {
  const submit = (event: FormEvent): void => { event.preventDefault(); onSubmit(); };
  return (
    <form className="space-y-3" noValidate onSubmit={submit}>
      <h3 className={HEADING}>{title}</h3>
      <p>{intro}</p>
      {children}
      {problem && <p role="alert" className={PROBLEM}>{problem}</p>}
      <button type="submit" disabled={isBusy} className={PRIMARY}>{isBusy ? 'Working…' : submitLabel}</button>
      {onCancel && <button type="button" disabled={isBusy} className={LINK} onClick={onCancel}>{cancelLabel}</button>}
    </form>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  isLong?: boolean;
  autoComplete?: string;
  placeholder?: string;
  isMoney?: boolean;
}

function Field({ label, value, onChange, type = 'text', isLong = false, autoComplete = 'off', placeholder, isMoney = false }: FieldProps): JSX.Element {
  const id = useId();
  return (
    <label htmlFor={id} className={LABEL}>{label}
      {isLong
        ? <textarea id={id} rows={2} className={INPUT} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        : <input id={id} type={type} className={INPUT} value={value} placeholder={placeholder} autoComplete={autoComplete} inputMode={isMoney ? 'numeric' : undefined} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}

function Choice({ label, value, options, onChange }: { label: string; value: string; options: Readonly<Record<string, string>>; onChange: (value: string) => void }): JSX.Element {
  const id = useId();
  return (
    <label htmlFor={id} className={LABEL}>{label}
      <select id={id} className={INPUT} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Not sure yet</option>
        {Object.entries(options).map(([code, words]) => <option key={code} value={code}>{words}</option>)}
      </select>
    </label>
  );
}

const orNull = (value: string): string | null => value.trim() || null;

function personProblem(name: string, phone: string, address: string): string | null {
  if (!name.trim()) return 'Add your full name.';
  if (LINK_LIKE.test(name) || LINK_LIKE.test(address)) return 'Check your name and address.';
  if (phone.trim() && !PHONE.test(phone.trim())) return 'Check your phone number.';
  return address.trim() && address.trim().length < 5 ? 'Check your address.' : null;
}

interface BuyerDetailsFormProps {
  details: OwnDetails | null;
  isBusy: boolean;
  onSave: (details: OwnDetails) => void;
  onLater: () => void;
}

export function BuyerDetailsForm({ details, isBusy, onSave, onLater }: BuyerDetailsFormProps): JSX.Element {
  const [name, setName] = useState(details?.fullName ?? details?.suggestedName ?? '');
  const [address, setAddress] = useState(details?.address ?? '');
  const [phone, setPhone] = useState(details?.phone ?? '');
  const [funding, setFunding] = useState(details?.funding ?? '');
  const [position, setPosition] = useState(details?.position ?? '');
  const [deposit, setDeposit] = useState(String(details?.deposit ?? ''));
  const [problem, setProblem] = useState<string | null>(null);
  const save = (): void => {
    const amount = deposit.trim() ? readPounds(deposit) : null;
    const found = personProblem(name, phone, address) ?? (deposit.trim() && amount === null ? 'Add the deposit in whole pounds.' : null);
    setProblem(found);
    if (!found) onSave({ fullName: orNull(name), address: orNull(address), phone: orNull(phone), funding: orNull(funding), position: orNull(position), isBuying: null, deposit: amount });
  };
  return (
    <FormShell
      title={details?.fullName ? 'Your details' : 'Welcome to the sale'} isBusy={isBusy} problem={problem} submitLabel="Save" onSubmit={save} onCancel={onLater}
      intro="A few details for the memorandum of sale. Your address, phone and email go to the conveyancers and any estate agent, not to the seller. Leave out anything you don’t know yet."
      cancelLabel={details?.fullName ? 'Cancel' : 'I’ll do this later'}
    >
      <Field label="Full name, with middle names" value={name} onChange={setName} autoComplete="name" />
      <Field label="Current address" value={address} onChange={setAddress} isLong />
      <Field label="Phone" value={phone} onChange={setPhone} type="tel" autoComplete="tel" />
      <Choice label="How are you paying?" value={funding} options={FUNDING} onChange={setFunding} />
      <Field label="Deposit on exchange" value={deposit} onChange={setDeposit} placeholder="£" isMoney />
      <Choice label="Do you have a home to sell first?" value={position} options={POSITION} onChange={setPosition} />
    </FormShell>
  );
}

interface SendFormProps {
  details: OwnDetails | null;
  content: MemorandumContent | null;
  facts: PropertyFacts;
  isFirst: boolean;
  isBusy: boolean;
  onSend: (details: OwnDetails, terms: MemorandumTerms) => void;
  onCancel?: () => void;
}

export function SendForm({ details, content, facts, isFirst, isBusy, onSend, onCancel }: SendFormProps): JSX.Element {
  const [name, setName] = useState(details?.fullName ?? details?.suggestedName ?? '');
  const [address, setAddress] = useState(details?.address ?? '');
  const [phone, setPhone] = useState(details?.phone ?? '');
  const [buying, setBuying] = useState(details?.isBuying === null || details?.isBuying === undefined ? '' : details.isBuying ? 'yes' : 'no');
  const [notes, setNotes] = useState(content?.notes ?? '');
  const [conditions, setConditions] = useState(content?.conditions ?? '');
  const [exchange, setExchange] = useState(content?.targetExchange ?? '');
  const [completion, setCompletion] = useState(content?.targetCompletion ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const send = (): void => {
    const found = personProblem(name, phone, address)
      ?? (LINK_LIKE.test(notes) || LINK_LIKE.test(conditions) ? 'Take out any web links.' : null)
      ?? (exchange && completion && completion < exchange ? 'Completion can’t be before exchange.' : null);
    setProblem(found);
    if (found) return;
    const tenure = facts.tenure ?? content?.property.tenure ?? null;
    onSend(
      { fullName: orNull(name), address: orNull(address), phone: orNull(phone), funding: null, position: null, isBuying: buying === '' ? null : buying === 'yes', deposit: null },
      {
        notes: notes.trim(), conditions: conditions.trim(), targetExchange: exchange, targetCompletion: completion,
        tenure, leaseYears: tenure === 'freehold' ? null : facts.leaseYears ?? content?.property.leaseYears ?? null, epc: facts.epc ?? content?.property.epc ?? null,
      },
    );
  };
  return (
    <FormShell
      title={isFirst ? 'Your memorandum is ready' : 'Send a new version'} isBusy={isBusy} problem={problem} submitLabel="Send it for signing" onSubmit={send} onCancel={onCancel}
      intro={isFirst
        ? 'Check it, add anything else you’ve agreed, then send it. Anything missing shows as “to be confirmed” and won’t hold you up.'
        : 'If the names, what’s included or the conditions change, you and your buyer both sign again.'}
    >
      <Field label="Your full name, with middle names" value={name} onChange={setName} autoComplete="name" />
      <Field label="Your current address" value={address} onChange={setAddress} isLong />
      <Field label="Your phone" value={phone} onChange={setPhone} type="tel" autoComplete="tel" />
      <Choice label="Are you buying another home?" value={buying} options={{ yes: 'Yes', no: 'No' }} onChange={setBuying} />
      <Field label="What’s included, and anything else agreed" value={notes} onChange={setNotes} isLong />
      <Field label="Special conditions or extra payments" value={conditions} onChange={setConditions} isLong placeholder="None" />
      <Field label="Target exchange" value={exchange} onChange={setExchange} type="date" />
      <Field label="Target completion" value={completion} onChange={setCompletion} type="date" />
    </FormShell>
  );
}

export function SignForm({ names, isBusy, onSign }: { names: string[]; isBusy: boolean; onSign: (name: string) => void }): JSX.Element {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isWrong, setIsWrong] = useState(false);
  const sign = (): void => {
    setProblem(name.trim() ? null : 'Type your full name to sign.');
    if (name.trim()) onSign(name.trim());
  };
  return (
    <>
      <FormShell
        title="Sign the memorandum" isBusy={isBusy} problem={problem} submitLabel="Sign" onSubmit={sign}
        intro="Signing confirms these details are correct. It doesn’t commit you to buy or sell."
      >
        <Field label={`Type your full name: ${names.join(' or ')}`} value={name} onChange={setName} autoComplete="name" />
      </FormShell>
      <button type="button" className={LINK} onClick={() => setIsWrong(true)}>Something’s wrong</button>
      {isWrong && <p role="status">Tell whoever sent it what needs changing. They correct it and send a new version.</p>}
    </>
  );
}

export function PriceForm({ price, isBusy, onChange, onCancel }: { price: number; isBusy: boolean; onChange: (amount: number) => void; onCancel: () => void }): JSX.Element {
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const change = (): void => {
    const amount = readPounds(typed);
    const found = !amount ? 'Add the new price in whole pounds.' : amount === price ? 'That’s the price already agreed.' : null;
    setProblem(found);
    if (amount && !found) onChange(amount);
  };
  return (
    <FormShell
      title="Change the agreed price" isBusy={isBusy} problem={problem} submitLabel="Save and send for signing" onSubmit={change} onCancel={onCancel}
      intro="Only change this once you’ve both agreed it. A new version goes to your buyer, and you both sign again. The old version stays on record."
    >
      <Field label="New agreed price" value={typed} onChange={setTyped} placeholder="£" isMoney />
    </FormShell>
  );
}
