import type { EngineEvent, MediaEngine } from '../engine';
import type { CallEvent } from '../machine';
import { callStore } from '../store';
import type { CallStore } from '../store';
import { createMockEngine } from './mock-engine';
import type { DemoControls } from './mock-engine';

/** Engine events and machine events are separate vocabularies on purpose. */
function toMachineEvent(event: EngineEvent, now: number): CallEvent {
  switch (event.type) {
    case 'incoming':
      return { type: 'INCOMING', call: event.call, at: now };
    case 'missed':
      return { type: 'MISSED' };
    case 'connected':
      return { type: 'CONNECTED', at: now, participants: event.participants };
    case 'participant-joined':
      return { type: 'PARTICIPANT_JOINED', participant: event.participant };
    case 'participant-left':
      return { type: 'PARTICIPANT_LEFT', id: event.id };
    case 'participant-changed':
      return { type: 'PARTICIPANT_CHANGED', id: event.id, patch: event.patch };
    case 'connection-lost':
      return { type: 'CONNECTION_LOST' };
    case 'connection-restored':
      return { type: 'CONNECTION_RESTORED' };
  }
}

/**
 * Connects an engine to the store and exposes the user's intents. Each intent
 * updates the machine and tells the engine; components never talk to the
 * engine directly.
 */
export function createController(store: CallStore, engine: MediaEngine & Partial<DemoControls>) {
  const ringingId = () => {
    const state = store.getState();
    return state.phase === 'ringing' ? state.call.id : undefined;
  };

  engine.subscribe((event) => {
    // An offer that arrives while the interpreter is busy (in a call, or still
    // rating the last one) is turned down, so the engine can offer again later.
    if (event.type === 'incoming' && store.getState().phase !== 'online') return engine.decline(event.call.id);
    // A late "missed" for an earlier offer must not dismiss the one ringing now.
    if (event.type === 'missed' && event.callId !== ringingId()) return;
    store.dispatch(toMachineEvent(event, Date.now()));
  });

  return {
    goOnline() {
      if (store.getState().phase !== 'checking') return;
      store.dispatch({ type: 'GO_ONLINE' });
      engine.goOnline();
    },
    cancelCheck: () => store.dispatch({ type: 'CANCEL_CHECK' }),
    goOffline() {
      store.dispatch({ type: 'GO_OFFLINE' });
      if (store.getState().phase === 'offline') engine.goOffline();
    },
    accept() {
      const id = ringingId();
      if (!id) return;
      store.dispatch({ type: 'ACCEPT' });
      engine.accept(id);
    },
    decline() {
      const id = ringingId();
      if (!id) return;
      store.dispatch({ type: 'DECLINE' });
      engine.decline(id);
    },
    setMic(on: boolean) {
      store.dispatch({ type: 'SET_MIC', on });
      engine.setMic(on);
    },
    setCamera(on: boolean) {
      store.dispatch({ type: 'SET_CAMERA', on });
      engine.setCamera(on);
    },
    hangUp() {
      store.dispatch({ type: 'HANG_UP', at: Date.now() });
      engine.hangUp();
    },
    finishRating: () => store.dispatch({ type: 'RATED' }),
    dropConnection: () => engine.dropConnection?.(),
    /** Leaving the interpreter area: stop the engine and forget the call. */
    shutdown() {
      engine.hangUp();
      engine.goOffline();
      store.dispatch({ type: 'RESET' });
    },
  };
}

export type CallController = ReturnType<typeof createController>;

let controller: CallController | undefined;

/** One engine per tab, created on first use and kept outside React. */
export function getController(you?: { name: string }): CallController {
  return (controller ??= createController(callStore, createMockEngine({ you })));
}
