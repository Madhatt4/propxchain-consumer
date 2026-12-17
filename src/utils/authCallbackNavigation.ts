// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

export const AUTH_CALLBACK_PATH = '/auth/callback';

export function goToAuthCallback(): void {
  window.location.assign(AUTH_CALLBACK_PATH);
}
