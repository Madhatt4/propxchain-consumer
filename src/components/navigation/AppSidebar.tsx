// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

/**
 * Left side menu under the AppTopBar, shared by every signed-in portal so
 * the dashboard, builder and agent views navigate the same way. Sections
 * are passed in; Profile, Settings, Help, Theme and Log out are the same everywhere. Below the lg
 * breakpoint the sidebar hides and the SectionTabs strip carries the same
 * sections, so nothing is lost on a phone.
 */

import { Fragment } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LifeBuoy, LogOut, Moon, Settings, Sun, User } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuthStore } from '@/stores/authStore';
import { SectionBadge, type SectionTab } from './SectionTabs';

export const SIDE_MENU_SLOT_ID = 'app-side-menu-slot';

interface AppSidebarProps {
  sections: SectionTab[];
  ariaLabel: string;
}

const ITEM_BASE =
  'flex min-h-10 items-center gap-2.5 rounded-md border-l-[3px] px-3 py-2 font-[DM_Sans] text-sm transition-colors';
const ITEM_ACTIVE = 'border-[#0D9488] bg-[var(--bg-section)] text-[var(--text-main)] font-medium';
const ITEM_INACTIVE =
  'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-section)] hover:text-[var(--text-main)]';

export default function AppSidebar({ sections, ariaLabel }: AppSidebarProps): JSX.Element {
  const navigate = useNavigate();
  const { toggleTheme, isDark } = useTheme();

  async function handleLogout(): Promise<void> {
    try {
      await useAuthStore.getState().logout();
    } finally {
      navigate('/login');
    }
  }

  return (
    <nav
      aria-label={ariaLabel}
      data-app-sidebar
      className="sticky top-[var(--app-header-h,4rem)] hidden h-[calc(100vh-var(--app-header-h,4rem))] w-[220px] shrink-0 flex-col gap-1 self-start overflow-y-auto border-r border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-5 md:flex print:!hidden"
    >
      {sections.map((section, index) => (
        <Fragment key={section.to}>
          {section.group && section.group !== sections[index - 1]?.group && (
            <p className="px-3 pb-1 pt-3 text-xs font-medium text-[var(--text-secondary)] first:pt-0">{section.group}</p>
          )}
          <NavLink
            to={section.to}
            end={section.end}
            className={({ isActive }) => `${ITEM_BASE} ${isActive ? ITEM_ACTIVE : ITEM_INACTIVE}`}
          >
            {section.label}
            <SectionBadge count={section.badge} />
          </NavLink>
        </Fragment>
      ))}
      <div id={SIDE_MENU_SLOT_ID} />
      <div className="mt-auto flex shrink-0 flex-col gap-1 border-t border-[var(--border-color)] pt-3">
        <NavLink
          to="/profile-setup"
          className={({ isActive }) => `${ITEM_BASE} ${isActive ? ITEM_ACTIVE : ITEM_INACTIVE}`}
        >
          <User size={16} strokeWidth={2} />
          Profile
        </NavLink>
        <NavLink
          to="/dashboard/settings"
          className={({ isActive }) => `${ITEM_BASE} ${isActive ? ITEM_ACTIVE : ITEM_INACTIVE}`}
        >
          <Settings size={16} strokeWidth={2} />
          Settings
        </NavLink>
        <NavLink
          to="/dashboard/support"
          className={({ isActive }) => `${ITEM_BASE} ${isActive ? ITEM_ACTIVE : ITEM_INACTIVE}`}
        >
          <LifeBuoy size={16} strokeWidth={2} />
          Help & Support
        </NavLink>
        <button type="button" onClick={toggleTheme} className={`${ITEM_BASE} ${ITEM_INACTIVE} w-full text-left`}>
          {isDark ? <Sun size={16} strokeWidth={2} /> : <Moon size={16} strokeWidth={2} />}
          {isDark ? 'Light mode' : 'Dark mode'}
        </button>
        <button type="button" onClick={handleLogout} className={`${ITEM_BASE} ${ITEM_INACTIVE} w-full text-left`}>
          <LogOut size={16} strokeWidth={2} />
          Log out
        </button>
      </div>
    </nav>
  );
}
