'use client';

import { useSyncExternalStore } from 'react';

import { initialCallState, transition } from './machine';
import type { CallEvent, CallState } from './machine';

/**
 * A minimal external store around the state machine. It lives at module
 * scope, outside React, so the call survives route changes and any component
 * can read it without a provider.
 */
export function createCallStore(initial: CallState = initialCallState) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    dispatch(event: CallEvent) {
      const next = transition(state, event);
      if (next === state) return;
      state = next;
      for (const listener of listeners) listener();
    },
  };
}

export type CallStore = ReturnType<typeof createCallStore>;

export const callStore = createCallStore();

const serverState = () => initialCallState;

export function useCallState(): CallState {
  return useSyncExternalStore(callStore.subscribe, callStore.getState, serverState);
}
