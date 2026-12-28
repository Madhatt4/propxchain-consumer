// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { resend, signUp, signInWithPassword, resetPasswordForEmail } = vi.hoisted(() => ({
  resend: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));
vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { resend, signUp, signInWithPassword, resetPasswordForEmail } },
}));
vi.mock('@/lib/analytics', () => ({ trackSignUp: vi.fn() }));

import { supabaseAuthService } from '../supabase.auth.service';

const EMAIL = 'new.user@example.com';
const PASSWORD = 'password-123';
const TOKEN = 'turnstile-token';
const METADATA = { name: 'Test', role: 'buyer' };

describe('supabaseAuthService captcha tokens', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resend.mockResolvedValue({ data: {}, error: null });
    signUp.mockResolvedValue({ data: { user: null }, error: null });
    signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: null });
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
  });

  it('should pass captchaToken to signUp when a token exists', async () => {
    await supabaseAuthService.signUp(EMAIL, PASSWORD, METADATA, TOKEN);

    expect(signUp.mock.calls[0][0].options.captchaToken).toBe(TOKEN);
    expect(signUp.mock.calls[0][0].options.data).toEqual(METADATA);
  });

  it('should send signUp options without captchaToken when there is no token', async () => {
    await supabaseAuthService.signUp(EMAIL, PASSWORD, METADATA);

    expect(signUp.mock.calls[0][0].options).not.toHaveProperty('captchaToken');
  });

  it('should pass captchaToken to signInWithPassword when a token exists', async () => {
    await supabaseAuthService.signIn(EMAIL, PASSWORD, TOKEN);

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: EMAIL,
      password: PASSWORD,
      options: { captchaToken: TOKEN },
    });
  });

  it('should call signInWithPassword with only email and password when there is no token', async () => {
    await supabaseAuthService.signIn(EMAIL, PASSWORD);

    expect(signInWithPassword).toHaveBeenCalledWith({ email: EMAIL, password: PASSWORD });
  });

  it('should pass captchaToken to the signup resend when a token exists', async () => {
    await supabaseAuthService.resendSignupConfirmation(EMAIL, TOKEN);

    expect(resend.mock.calls[0][0].options.captchaToken).toBe(TOKEN);
  });

  it('should send the resend without captchaToken when there is no token', async () => {
    await supabaseAuthService.resendSignupConfirmation(EMAIL);

    expect(resend.mock.calls[0][0].options).not.toHaveProperty('captchaToken');
  });

  it('should pass captchaToken to resetPasswordForEmail when a token exists', async () => {
    await supabaseAuthService.resetPassword(EMAIL, TOKEN);

    expect(resetPasswordForEmail).toHaveBeenCalledWith(EMAIL, {
      redirectTo: `${window.location.origin}/reset-password`,
      captchaToken: TOKEN,
    });
  });

  it('should call resetPasswordForEmail with only the redirect when there is no token', async () => {
    await supabaseAuthService.resetPassword(EMAIL);

    expect(resetPasswordForEmail).toHaveBeenCalledWith(EMAIL, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  });
});
