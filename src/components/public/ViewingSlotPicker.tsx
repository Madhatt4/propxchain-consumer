// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { slotsByDay } from '@/services/viewingRequest.service';

const LABEL_CLASS = 'block font-[DM_Sans] text-sm font-medium text-[#374151]';
const SELECT_CLASS =
  'mt-1 block min-h-11 w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 font-[DM_Sans] text-sm text-[#1A1A1A] focus:border-[#0D9488] focus:outline-none focus:ring-1 focus:ring-[#0D9488]';

export interface ViewingSlotPickerProps {
  slots: readonly string[];
  agencyName: string;
  value: string;
  onChange: (slot: string) => void;
}

export function ViewingSlotPicker({ slots, agencyName, value, onChange }: ViewingSlotPickerProps): JSX.Element | null {
  if (slots.length === 0) return null;
  return (
    <div>
      <label htmlFor="viewing-request-slot" className={LABEL_CLASS}>Pick a time (optional)</label>
      <p id="viewing-request-slot-hint" className="mt-1 font-[DM_Sans] text-sm text-[#6B7280]">
        These are the times {agencyName} has free. They will confirm your viewing by email.
      </p>
      <select id="viewing-request-slot" aria-describedby="viewing-request-slot-hint" value={value} onChange={(e) => onChange(e.target.value)} className={SELECT_CLASS}>
        <option value="">No time picked</option>
        {slotsByDay(slots).map((day) => (
          <optgroup key={day.day} label={day.day}>
            {day.times.map((time) => <option key={time.value} value={time.value}>{`${day.day}, ${time.label}`}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
