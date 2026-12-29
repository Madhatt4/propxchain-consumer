// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

(() => {
  const APP_ORIGINS = ['capacitor://localhost', 'https://localhost'];
  const MESSAGE_SOURCE = 'propxchain-app-check';
  const SITE_KEY_PATTERN = /^[0-9]x[0-9A-Za-z_-]{10,100}$/;
  const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  if (window.parent === window) return;

  const send = (status, token) => {
    const message = { source: MESSAGE_SOURCE, status };
    if (token) message.token = token;
    for (const origin of APP_ORIGINS) {
      try {
        window.parent.postMessage(message, origin);
      } catch (error) {
        console.warn(`app-check: this browser refused the target ${origin}`, error);
      }
    }
  };

  const siteKey = new URLSearchParams(window.location.search).get('sitekey') ?? '';
  if (!SITE_KEY_PATTERN.test(siteKey)) {
    send('failed');
    return;
  }

  const script = document.createElement('script');
  script.src = SCRIPT_SRC;
  script.async = true;
  script.onerror = () => send('failed');
  script.onload = () => {
    if (!window.turnstile) {
      send('failed');
      return;
    }
    try {
      window.turnstile.render(document.getElementById('check'), {
        sitekey: siteKey,
        callback: (token) => send('token', token),
        'expired-callback': () => send('expired'),
        'error-callback': () => send('failed'),
        'timeout-callback': () => send('failed'),
      });
      send('ready');
    } catch (error) {
      console.warn('app-check: Turnstile could not render', error);
      send('failed');
    }
  };
  document.head.appendChild(script);
})();
