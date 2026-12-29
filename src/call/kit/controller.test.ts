import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { EngineEvent, MediaEngine } from '../engine';
import type { CallInfo } from '../machine';
import { createCallStore } from '../store';
import { createController } from './controller';
import { createMockEngine } from './mock-engine';

const delays = { firstOffer: 100, nextOffer: 500, ringTimeout: 1000, connect: 50, secondParticipant: 200, speakerChange: 300, reconnect: 400 };

function setup() {
  const store = createCallStore();
  const engine = createMockEngine({ delays, you: { name: 'Inés Morel' } });
  const emitted: EngineEvent['type'][] = [];
  engine.subscribe((event) => void emitted.push(event.type));
  const controller = createController(store, engine);
  store.dispatch({ type: 'CHECK_DEVICES' });
  controller.goOnline();
  return { store, controller, emitted, phase: () => store.getState().phase };
}

/** An engine that says only what the test tells it to. */
function setupScripted() {
  const store = createCallStore();
  let listener: (event: EngineEvent) => void = () => {};
  const engine = {
    goOnline: vi.fn(),
    goOffline: vi.fn(),
    accept: vi.fn(),
    decline: vi.fn(),
    setMic: vi.fn(),
    setCamera: vi.fn(),
    hangUp: vi.fn(),
    subscribe(next) {
      listener = next;
      return () => {};
    },
  } satisfies MediaEngine;
  const controller = createController(store, engine);
  store.dispatch({ type: 'CHECK_DEVICES' });
  controller.goOnline();
  const call = (id: string): CallInfo => ({ id, caller: 'Petra Novak', account: 'Harbor Street Legal Aid', language: 'Spanish', modality: 'audio', emergency: false });
  return { store, controller, engine, call, emit: (event: EngineEvent) => listener(event) };
}

describe('controller with the mock engine', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('offers a call after going online and connects it on accept', () => {
    const { store, controller, phase } = setup();
    expect(phase()).toBe('online');
    vi.advanceTimersByTime(100);
    expect(phase()).toBe('ringing');

    controller.accept();
    expect(phase()).toBe('connecting');
    vi.advanceTimersByTime(50);
    const live = store.getState();
    expect(live.phase === 'live' && live.participants.map((p) => p.name)).toEqual(['Inés Morel', 'Dr. Hana Castillo']);

    vi.advanceTimersByTime(200);
    const joined = store.getState();
    expect(joined.phase === 'live' && joined.participants).toHaveLength(3);
  });

  it('marks an unanswered call as missed and offers the next one', () => {
    const { phase } = setup();
    vi.advanceTimersByTime(100);
    expect(phase()).toBe('ringing');
    vi.advanceTimersByTime(1000);
    expect(phase()).toBe('online');
    vi.advanceTimersByTime(500);
    expect(phase()).toBe('ringing');
  });

  it('reconnects after a dropped connection', () => {
    const { controller, phase } = setup();
    vi.advanceTimersByTime(100);
    controller.accept();
    vi.advanceTimersByTime(50);
    controller.dropConnection();
    expect(phase()).toBe('reconnecting');
    vi.advanceTimersByTime(400);
    expect(phase()).toBe('live');
  });

  it('stops the call\'s timers on hang-up: the engine says nothing until the next offer', () => {
    const { controller, emitted, phase } = setup();
    vi.advanceTimersByTime(100);
    controller.accept();
    vi.advanceTimersByTime(50);
    controller.hangUp();
    expect(phase()).toBe('ended');
    emitted.length = 0;
    // The second participant (200 ms) and the speaker changes (300 ms) were due in this window.
    vi.advanceTimersByTime(499);
    expect(emitted).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(emitted).toEqual(['incoming']);
  });

  it('turns down an offer that arrives while the last call is being rated', () => {
    const { store, controller, engine, call, emit } = setupScripted();
    emit({ type: 'incoming', call: call('R-1') });
    controller.accept();
    emit({ type: 'connected', participants: [] });
    controller.hangUp();
    expect(store.getState().phase).toBe('ended');

    emit({ type: 'incoming', call: call('R-2') });
    expect(engine.decline).toHaveBeenCalledWith('R-2');
    expect(store.getState().phase).toBe('ended');
  });

  it('ignores a late "missed" for an earlier offer', () => {
    const { store, controller, call, emit } = setupScripted();
    emit({ type: 'incoming', call: call('R-1') });
    controller.decline();
    emit({ type: 'incoming', call: call('R-2') });
    emit({ type: 'missed', callId: 'R-1' });
    expect(store.getState()).toMatchObject({ phase: 'ringing', call: { id: 'R-2' } });
    emit({ type: 'missed', callId: 'R-2' });
    expect(store.getState().phase).toBe('online');
  });

  it('goes offline and stays silent', () => {
    const { controller, phase } = setup();
    controller.goOffline();
    vi.advanceTimersByTime(5000);
    expect(phase()).toBe('offline');
  });

  it('shuts down from a live call', () => {
    const { controller, phase } = setup();
    vi.advanceTimersByTime(100);
    controller.accept();
    vi.advanceTimersByTime(50);
    controller.shutdown();
    vi.advanceTimersByTime(5000);
    expect(phase()).toBe('offline');
  });
});
