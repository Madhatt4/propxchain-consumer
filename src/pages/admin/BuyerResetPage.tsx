// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React, { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import AppTopBar from '@/components/navigation/AppTopBar';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { resetBuyer } from '@/services/buyerReset.service';

const FIELD_CLASS =
  'mt-1 w-full max-w-md rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-gray-600 dark:bg-gray-800 dark:text-white';
const BUTTON_CLASS =
  'mt-4 inline-flex min-h-11 items-center rounded-md bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60';

function confirmQuestion(transactionId: string): string {
  return `Remove the buyer from ${transactionId}? They and their conveyancer lose access to the sale straight away. If an estate agent has an agreed offer on it, the sale is recorded as fallen through and the property goes back on the market.`;
}

interface ResetState {
  message: string | null;
  error: string | null;
  isSaving: boolean;
}

function useBuyerReset(): ResetState & { submit: (transactionId: string) => Promise<void> } {
  const [state, setState] = useState<ResetState>({ message: null, error: null, isSaving: false });
  const submit = async (rawId: string): Promise<void> => {
    const transactionId = rawId.trim();
    if (transactionId === '') return setState({ message: null, error: 'Enter the sale ID', isSaving: false });
    if (!window.confirm(confirmQuestion(transactionId))) return;
    setState({ message: null, error: null, isSaving: true });
    const result = await resetBuyer(transactionId);
    if (!result.ok) return setState({ message: null, error: result.message, isSaving: false });
    const message = result.isPending
      ? `${transactionId} is recorded as fallen through, but the buyer has not been removed yet. It is retried when the agent next opens the property; run this again to retry now.`
      : `The buyer has been removed from ${transactionId}. The sale is open to a new buyer.`;
    setState({ message, error: null, isSaving: false });
  };
  return { ...state, submit };
}

const BuyerResetPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading } = useIsAdmin();
  const [transactionId, setTransactionId] = useState('');
  const reset = useBuyerReset();

  useEffect(() => {
    if (!isLoading && !isAdmin) navigate('/dashboard');
  }, [isLoading, isAdmin, navigate]);

  if (!isAdmin) return null;

  const handleSubmit = (event: FormEvent): void => {
    event.preventDefault();
    void reset.submit(transactionId);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <AppTopBar title="Reset a buyer" backTo="/admin" backLabel="Back to admin dashboard" isAdmin />
      <main className="px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reset the buyer on a sale</h1>
        <p className="mt-1 max-w-2xl text-sm text-gray-600 dark:text-gray-400">
          For a buyer who has pulled out and will not sign in to leave. It removes the buyer and their conveyancer from the sale and
          opens it to a new buyer. It cannot be used once contracts have exchanged, and it is written to the sale&apos;s audit trail.
        </p>
        <form onSubmit={handleSubmit} noValidate className="mt-6">
          <label htmlFor="buyer-reset-sale-id" className="block text-sm font-medium text-gray-900 dark:text-white">Sale ID</label>
          <input
            id="buyer-reset-sale-id" type="text" autoComplete="off" value={transactionId}
            onChange={(event) => setTransactionId(event.target.value)} className={FIELD_CLASS}
          />
          <div>
            <button type="submit" disabled={reset.isSaving} className={BUTTON_CLASS}>{reset.isSaving ? 'Removing…' : 'Remove the buyer'}</button>
          </div>
        </form>
        {reset.message && <p role="status" className="mt-4 max-w-2xl text-sm text-gray-900 dark:text-white">{reset.message}</p>}
        {reset.error && <p role="alert" className="mt-4 max-w-2xl text-sm text-red-700 dark:text-red-300">{reset.error}</p>}
      </main>
    </div>
  );
};

export default BuyerResetPage;
