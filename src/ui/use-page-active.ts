'use client';

import { useSyncExternalStore } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';

function subscribe(notify: () => void) {
  const media = window.matchMedia(REDUCED);
  document.addEventListener('visibilitychange', notify);
  media.addEventListener('change', notify);
  return () => {
    document.removeEventListener('visibilitychange', notify);
    media.removeEventListener('change', notify);
  };
}

/**
 * True while decorative motion should run: the tab is visible and the user
 * has not asked for reduced motion. False on the server, so nothing moves
 * before the page is interactive.
 */
export function usePageActive(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => !document.hidden && !window.matchMedia(REDUCED).matches,
    () => false,
  );
}
