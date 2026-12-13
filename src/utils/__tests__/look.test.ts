// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { beforeEach, describe, expect, it } from 'vitest';

import { DEFAULT_LOOK, LOOK_OPTIONS, applyLook, getLook, saveLook } from '../look';

describe('look preference', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.look;
  });

  it('should fall back to the default look when nothing is saved', () => {
    expect(getLook()).toBe(DEFAULT_LOOK);
  });

  it('should fall back to the default look when the saved value is not a known look', () => {
    localStorage.setItem('settings', JSON.stringify({ look: 'neon' }));

    expect(getLook()).toBe(DEFAULT_LOOK);
  });

  it('should fall back to the default look when the saved settings are not valid JSON', () => {
    localStorage.setItem('settings', '{broken');

    expect(getLook()).toBe(DEFAULT_LOOK);
  });

  it('should return the saved look', () => {
    localStorage.setItem('settings', JSON.stringify({ look: 'warm' }));

    expect(getLook()).toBe('warm');
  });

  it('should keep the saved dark or light choice when a look is saved', () => {
    localStorage.setItem('settings', JSON.stringify({ theme: 'dark' }));

    saveLook('expressive');

    expect(JSON.parse(localStorage.getItem('settings') ?? '{}')).toEqual({ theme: 'dark', look: 'expressive' });
  });

  it('should put the look on the document so the stylesheet can pick it up', () => {
    saveLook('warm');

    expect(document.documentElement.dataset.look).toBe('warm');
  });

  it('should apply a look without saving it', () => {
    applyLook('expressive');

    expect(document.documentElement.dataset.look).toBe('expressive');
    expect(localStorage.getItem('settings')).toBeNull();
  });

  it('should offer exactly the three looks', () => {
    expect(LOOK_OPTIONS.map((option) => option.id)).toEqual(['glass', 'expressive', 'warm']);
  });
});
