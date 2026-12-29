'use client';

import dynamic from 'next/dynamic';
import { useEffect } from 'react';

import { callStore, useCallState } from './store';

/*
 * The call kit (engine, dialogs, mini bar and their CSS) is a separate chunk.
 * It is requested the first time the interpreter leaves "offline", so pages
 * that never take a call never download it.
 */
const CallOverlays = dynamic(() => import('./kit/overlays'), { ssr: false });

/**
 * Mounted once in the interpreter layout, above the pages, which is what
 * keeps a call alive while the user moves between them.
 */
export function CallSurface({ name }: { name: string }) {
  const state = useCallState();

  // Signing out unmounts the layout: stop the engine with it.
  useEffect(
    () => () => {
      if (callStore.getState().phase === 'offline') return;
      void import('./kit/controller').then(({ getController }) => getController().shutdown());
    },
    [],
  );

  return state.phase === 'offline' ? null : <CallOverlays name={name} />;
}
