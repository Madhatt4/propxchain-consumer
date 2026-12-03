import { beforeEach, describe, expect, it } from 'vitest';
import { LEGACY_ROLE_STORAGE_KEYS, clearLegacyRoleKeys } from '../legacyOnboardingKeys';

describe('clearLegacyRoleKeys', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should remove every legacy role key left by older builds', () => {
    for (const key of LEGACY_ROLE_STORAGE_KEYS) localStorage.setItem(key, 'seller');

    clearLegacyRoleKeys();

    for (const key of LEGACY_ROLE_STORAGE_KEYS) expect(localStorage.getItem(key)).toBeNull();
  });

  it('should remove the userType, onboardingRole and userName keys', () => {
    localStorage.setItem('userType', 'seller');
    localStorage.setItem('onboardingRole', 'seller');
    localStorage.setItem('userName', 'Sam Seller');

    clearLegacyRoleKeys();

    expect(localStorage.getItem('userType')).toBeNull();
    expect(localStorage.getItem('onboardingRole')).toBeNull();
    expect(localStorage.getItem('userName')).toBeNull();
  });

  it('should leave unrelated keys alone', () => {
    localStorage.setItem('propxchain-auth', 'kept');

    clearLegacyRoleKeys();

    expect(localStorage.getItem('propxchain-auth')).toBe('kept');
  });
});
