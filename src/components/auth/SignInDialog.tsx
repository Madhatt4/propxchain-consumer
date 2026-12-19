// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import React, { useEffect, useRef } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';

import LoginForm, { LOGIN_FORM_LEDE_ID } from './LoginForm';
import { useAuthStore } from '../../stores/authStore';
import { getPostLoginRoute } from '../../pages/auth/postLoginRoute';
import './auth-glass.css';

/** Search param that opens the dialog. */
export const SIGN_IN_PARAM = 'signin';

/** What the landing page's "Log in" links point at. */
export const SIGN_IN_URL = `/?${SIGN_IN_PARAM}=1`;

const SignInDialog: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const { isAuthenticated, isInitialized } = useAuthStore();

  const isOpen = searchParams.get(SIGN_IN_PARAM) !== null;

  // The nav offers "Log in" whether or not you already are, and /login has
  // always answered that by sending a signed-in visitor to their dashboard.
  // The card has to do the same or it asks people to sign in twice.
  //
  // getPostLoginRoute() consumes the pending-invite localStorage entry as a
  // side effect, so it must run at most once — the same StrictMode
  // double-invoke hazard LoginPage guards against.
  const hasRedirectedRef = useRef(false);
  useEffect(() => {
    if (hasRedirectedRef.current) return;
    if (isOpen && isInitialized && isAuthenticated) {
      hasRedirectedRef.current = true;
      navigate(getPostLoginRoute(), { replace: true });
    }
  }, [isOpen, isInitialized, isAuthenticated, navigate]);

  const close = (): void => {
    // Popping returns to a clean landing URL and leaves no card behind the
    // Back button. Someone who opened a shared /?signin=1 link has nothing to
    // pop — `key` is 'default' only on the first entry of a session — so drop
    // the param instead of walking them off the site. Other params (utm_*)
    // are preserved either way.
    if (location.key === 'default') {
      const next = new URLSearchParams(searchParams);
      next.delete(SIGN_IN_PARAM);
      setSearchParams(next, { replace: true });
    } else {
      navigate(-1);
    }
  };

  return (
    <DialogPrimitive.Root
      open={isOpen && !isAuthenticated}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[150] bg-[#06262A]/45 backdrop-blur-[6px] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />

        <DialogPrimitive.Content
          aria-describedby={LOGIN_FORM_LEDE_ID}
          className="fixed inset-x-0 bottom-0 z-[151] px-auth px-auth-sheet max-h-[92vh] overflow-y-auto rounded-t-2xl text-[#1A1A1A] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[85vh] sm:w-[26rem] sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=closed]:zoom-out-95 sm:data-[state=open]:zoom-in-95"
        >
          {/* The card floats over marketing copy with no other chrome — the
              wordmark is the only thing saying whose password box this is. */}
          <div className="flex items-center justify-between rounded-t-2xl border-b border-[rgba(148,163,184,0.32)] bg-white/40 py-3 pl-6 pr-14">
            <span className="font-fraunces text-base font-semibold tracking-tight text-[#1A1A1A]">
              PropX<span className="text-[#0F766E]">chain</span>
            </span>
            <span className="font-geist-mono text-[10px] uppercase tracking-[0.16em] text-[#0F766E]">
              Secure sign-in
            </span>
          </div>

          <DialogPrimitive.Close
            aria-label="Close sign in"
            className="absolute right-3 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-md text-[#3D4853] transition-colors hover:bg-white/70 hover:text-[#1A1A1A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
          >
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>

          <div className="px-6 pb-7 pt-6">
            <DialogPrimitive.Title className="font-fraunces text-[1.75rem] font-bold leading-tight tracking-tight text-[#1A1A1A]">
              Sign in.
            </DialogPrimitive.Title>

            <LoginForm onSuccess={() => navigate(getPostLoginRoute())} />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default SignInDialog;
