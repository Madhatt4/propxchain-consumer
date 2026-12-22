// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useQuery } from '@tanstack/react-query';
import { CircleAlert } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { ErasureError, eraseUser, previewErasure } from '@/services/userErasure.service';
import { useAuthStore } from '@/stores/authStore';
import { blockerText, deletedLines, erasureErrorText, keptLines } from './erasureCopy';

export interface EraseUserTarget {
  principal: string;
  displayName: string;
}

interface EraseUserDialogProps {
  target: EraseUserTarget;
  onClose: () => void;
  onErased: () => void | Promise<void>;
}

const messageFor = (error: unknown): string =>
  error instanceof ErasureError ? erasureErrorText(error) : 'Could not read their records, so nothing was deleted. Try again.';

function Lines({ title, items }: { title: string; items: string[] }): JSX.Element {
  return (
    <section>
      <h3 className="text-sm font-semibold text-[var(--text-main)]">{title}</h3>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-[var(--text-secondary)]">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </section>
  );
}

export function EraseUserDialog({ target, onClose, onErased }: EraseUserDialogProps): JSX.Element {
  const ownPrincipal = useAuthStore((state) => state.principalId);
  const { toast } = useToast();
  const confirmId = useId();
  const [typed, setTyped] = useState('');
  const [isErasing, setIsErasing] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const preview = useQuery({
    queryKey: ['admin', 'erasure-preview', target.principal],
    queryFn: () => previewErasure(target.principal, ownPrincipal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const plan = preview.data;
  const isBlocked = Boolean(plan && plan.blockers.length > 0);
  const isConfirmed = Boolean(plan) && typed.trim().toLowerCase() === plan?.confirmWith.toLowerCase();

  const erase = async (): Promise<void> => {
    setIsErasing(true);
    setFailure(null);
    try {
      await eraseUser(target.principal, ownPrincipal, typed);
      toast({ title: 'Deleted completely', description: target.displayName });
      await onErased();
      onClose();
    } catch (error) {
      setFailure(messageFor(error));
    } finally {
      setIsErasing(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !isErasing) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isBlocked ? 'Cannot delete' : 'Delete'} {target.displayName}</DialogTitle>
          <DialogDescription>
            {isBlocked ? 'Nothing has been changed.' : 'Removes their account and personal details for good. This cannot be undone.'}
          </DialogDescription>
        </DialogHeader>
        {preview.isLoading && <p className="py-6 text-center text-sm text-[var(--text-secondary)]">Checking everything held about them…</p>}
        {preview.isError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{messageFor(preview.error)}</p>}
        {plan && isBlocked && (
          <ul className="space-y-3">
            {plan.blockers.map((blocker) => (
              <li key={blocker.code} className="flex gap-2 text-sm text-[var(--text-main)]">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                <span className="min-w-0">
                  {blockerText(blocker)}
                  {blocker.items && <span className="block break-all text-xs text-[var(--text-secondary)]">{blocker.items.join(', ')}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {plan && !isBlocked && (
          <div className="space-y-4">
            <Lines title="Will be deleted" items={['Their sign-in and blockchain profile', ...deletedLines(plan.hits, plan.files)]} />
            <Lines title="Will be kept" items={keptLines(plan.hits)} />
            <div>
              <label htmlFor={confirmId} className="text-sm text-[var(--text-main)]">
                Type <strong className="break-all font-semibold">{plan.confirmWith}</strong> to confirm
              </label>
              <Input id={confirmId} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} className="mt-1" />
            </div>
            {failure && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{failure}</p>}
          </div>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={isErasing}>{isBlocked ? 'Close' : 'Cancel'}</Button>
          {plan && !isBlocked && (
            <Button variant="destructive" onClick={() => void erase()} disabled={!isConfirmed || isErasing}>
              {isErasing ? 'Deleting…' : 'Delete completely'}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
