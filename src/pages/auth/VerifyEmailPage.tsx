// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React from 'react';
import { useNavigate } from 'react-router-dom';
import AuthShell from '../../components/auth/AuthShell';
import ResendConfirmation from '../../components/auth/ResendConfirmation';
import { useAuthStore } from '../../stores/authStore';

const VerifyEmailPage: React.FC = () => {
  const navigate = useNavigate();
  const email = useAuthStore((s) => s.supabaseUser?.email ?? '');
  const logout = useAuthStore((s) => s.logout);

  const signOut = async (): Promise<void> => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <AuthShell>
      <div className="text-center">
        <h1 className="font-fraunces text-[2rem] font-semibold leading-tight tracking-tight text-[#1A1A1A] sm:text-[2.5rem]">
          Check your email.
        </h1>
        <p className="mt-4 font-dm-sans text-base text-[#3D4853]">
          {email ? (
            <>
              We sent a verification link to <strong>{email}</strong>. Click it, then sign in again.
            </>
          ) : (
            'We sent you a verification link. Click it, then sign in again.'
          )}
        </p>
        {email && <ResendConfirmation email={email} align="center" />}
        <p className="mt-8 font-dm-sans text-sm text-[#3D4853]">
          Wrong account?{' '}
          <button type="button" onClick={() => void signOut()} className="text-[#0F766E] hover:underline">
            Sign out
          </button>
        </p>
      </div>
    </AuthShell>
  );
};

export default VerifyEmailPage;
