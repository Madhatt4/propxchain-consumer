// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, ShieldCheck, Eye } from 'lucide-react';
import './auth-glass.css';

export interface AuthShellTopLink {
  label: string;
  to: string;
}

interface AuthShellProps {
  children: React.ReactNode;
  topLink?: AuthShellTopLink;
}

const TRUST_POINTS = [
  { icon: Eye, text: 'Every step of your sale or purchase in view' },
  { icon: ShieldCheck, text: 'Milestones recorded on-chain, in real time' },
  { icon: Lock, text: 'HM Land Registry data, CLC-verified conveyancers' },
];

const Wordmark: React.FC<{ className: string }> = ({ className }) => (
  <Link to="/" className={`font-fraunces font-bold tracking-tight text-[#1A1A1A] transition-colors hover:text-[#0F766E] ${className}`}>
    PropX<span className="text-[#0F766E]">chain</span>
  </Link>
);

const AuthShell: React.FC<AuthShellProps> = ({ children, topLink }) => {
  return (
    <div className="px-auth px-auth-page">
      <header className="px-auth-glass mx-3 mt-3 flex items-center justify-between px-5 py-3 lg:hidden">
        <Wordmark className="text-xl" />
        {topLink && (
          <Link to={topLink.to} className="font-dm-sans text-sm font-medium text-[#0F766E] hover:underline">
            {topLink.label}
          </Link>
        )}
      </header>

      <div className="grid min-h-[calc(100vh-76px)] gap-6 p-3 lg:min-h-screen lg:grid-cols-[minmax(360px,40%)_1fr] lg:p-6 xl:grid-cols-[minmax(420px,40%)_1fr]">
        <aside className="px-auth-glass relative hidden overflow-hidden lg:block">
          <div className="relative z-10 flex h-full flex-col px-12 py-10 xl:px-14">
            <Wordmark className="text-2xl" />

            <div className="mt-auto pb-2">
              <p className="font-dm-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#0F766E]">
                Your property. Your transaction. Your control.
              </p>
              <p className="mt-3 max-w-[18ch] font-fraunces text-4xl font-bold leading-[1.1] text-[#1A1A1A] xl:text-[2.75rem]">
                Take control of your property transaction.
              </p>
              <ul className="mt-10 space-y-3">
                {TRUST_POINTS.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3 font-dm-sans text-sm text-[#3D4853]">
                    <span className="px-auth-tile !h-8 !w-8 !rounded-[10px]">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        <main className="flex items-center justify-center py-6 sm:px-6 lg:py-0">
          <div className="w-full max-w-[460px]">
            {topLink && (
              <div className="mb-4 hidden justify-end lg:flex">
                <Link to={topLink.to} className="font-dm-sans text-sm font-medium text-[#0F766E] hover:underline">
                  {topLink.label}
                </Link>
              </div>
            )}
            <div className="px-auth-card px-6 py-8 sm:px-10 sm:py-10">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AuthShell;
