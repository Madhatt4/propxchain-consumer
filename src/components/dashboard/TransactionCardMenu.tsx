// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useEffect, useRef, useState } from 'react';
import { DoorOpen, MoreVertical, Scale, SquarePen, Trash2 } from 'lucide-react';

import type { MouseEvent as ReactMouseEvent, ReactElement } from 'react';
import type { RemoveAction } from '@/lib/dealRemoval';

const ICON_BUTTON =
  'flex h-11 w-11 items-center justify-center rounded-lg border-none bg-transparent text-[var(--text-muted)] transition-colors duration-200 ease-out hover:bg-[var(--bg-section)] hover:text-[var(--text-main)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600';

const MENU_ITEM =
  'flex w-full items-center gap-2 px-4 py-3 text-left text-sm transition-colors duration-150 ease-out';

interface TransactionCardMenuProps {
  id: string;
  modeLabel: string;
  typeLabel: string;
  onEdit: () => void;
  onViewAsConveyancer?: () => void;
  removeAction: RemoveAction;
  onRemove: () => void;
}

function useDismissOnOutsideOrEscape(isOpen: boolean, close: () => void): React.RefObject<HTMLDivElement> {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return undefined;
    const handlePointerDown = (event: MouseEvent): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, close]);
  return ref;
}

export function TransactionCardMenu({
  id,
  modeLabel,
  typeLabel,
  onEdit,
  onViewAsConveyancer,
  removeAction,
  onRemove,
}: TransactionCardMenuProps): ReactElement {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [close] = useState(() => (): void => setIsMenuOpen(false));
  const menuRef = useDismissOnOutsideOrEscape(isMenuOpen, close);
  const stop = (event: ReactMouseEvent): void => event.stopPropagation();
  const choose = (action: () => void) => (event: ReactMouseEvent): void => {
    stop(event);
    close();
    action();
  };

  return (
    <div className="flex shrink-0 gap-0.5">
      <button type="button" className={ICON_BUTTON} title="Edit property details" aria-label="Edit property details" onClick={choose(onEdit)}>
        <SquarePen size={16} strokeWidth={2} />
      </button>

      <div className="relative" ref={menuRef} onClick={stop}>
        <button
          type="button"
          className={ICON_BUTTON}
          title="More actions"
          aria-label="More actions"
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          onClick={(event) => {
            stop(event);
            setIsMenuOpen((open) => !open);
          }}
        >
          <MoreVertical size={16} strokeWidth={2} />
        </button>

        {isMenuOpen && (
          <div
            role="menu"
            className="absolute bottom-full right-0 z-30 mb-1 w-56 overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
          >
            <div className="flex flex-col gap-1 px-4 py-3">
              <span className="font-mono text-[11px] text-[var(--text-muted)]">#{id.slice(0, 12)}…</span>
              <span className="text-xs text-[var(--text-secondary)]">
                {modeLabel} · {typeLabel}
              </span>
            </div>
            <div className="h-px bg-[var(--border-light)]" />
            {onViewAsConveyancer && (
              <>
                <button type="button" role="menuitem" className={`${MENU_ITEM} text-[var(--text-main)] hover:bg-[var(--bg-section)]`} onClick={choose(onViewAsConveyancer)}>
                  <Scale size={16} strokeWidth={2} />
                  <span>View as conveyancer</span>
                </button>
                <div className="h-px bg-[var(--border-light)]" />
              </>
            )}
            {removeAction !== 'none' && (
              <button type="button" role="menuitem" className={`${MENU_ITEM} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30`} onClick={choose(onRemove)}>
                {removeAction === 'delete' ? <Trash2 size={16} strokeWidth={2} /> : <DoorOpen size={16} strokeWidth={2} />}
                <span>{removeAction === 'delete' ? 'Delete transaction' : 'Leave transaction'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
