import { describe, expect, it } from 'vitest';

import { hasActiveCall, initialCallState, transition } from './machine';
import type { CallEvent, CallInfo, CallState, Participant } from './machine';

const call: CallInfo = { id: 'R-1', caller: 'Hana Castillo', account: 'Cedar Valley Hospital', language: 'Spanish', modality: 'video', emergency: false };
const you: Participant = { id: 'you', name: 'Inés Morel', role: 'Interpreter', you: true, mic: true, camera: true, speaking: false };
const caller: Participant = { id: 'caller', name: call.caller, role: call.account, mic: true, camera: true, speaking: false };

const run = (events: CallEvent[], from: CallState = initialCallState) => events.reduce(transition, from);

const toLive: CallEvent[] = [
  { type: 'CHECK_DEVICES' },
  { type: 'GO_ONLINE' },
  { type: 'INCOMING', call, at: 1_000 },
  { type: 'ACCEPT' },
  { type: 'CONNECTED', at: 9_000, participants: [you, caller] },
];

describe('call state machine', () => {
  it('walks the whole call: offline to rated', () => {
    const phases: string[] = [];
    let state: CallState = initialCallState;
    for (const event of [
      ...toLive,
      { type: 'CONNECTION_LOST' },
      { type: 'CONNECTION_RESTORED' },
      { type: 'HANG_UP', at: 69_000 },
      { type: 'RATED' },
    ] satisfies CallEvent[]) {
      state = transition(state, event);
      phases.push(state.phase);
    }
    expect(phases).toEqual(['checking', 'online', 'ringing', 'connecting', 'live', 'reconnecting', 'live', 'ended', 'online']);
  });

  it('reports wait and length when the call ends', () => {
    const ended = run([...toLive, { type: 'HANG_UP', at: 69_000 }]);
    // The log counts from the offer: offered + wait + length is when it ended.
    expect(ended).toMatchObject({ phase: 'ended', waitSec: 8, durationSec: 60, offeredAt: 1_000 });
  });

  it('starts an audio call with the camera off', () => {
    const live = run([
      { type: 'CHECK_DEVICES' },
      { type: 'GO_ONLINE' },
      { type: 'INCOMING', call: { ...call, modality: 'audio' }, at: 0 },
      { type: 'ACCEPT' },
      { type: 'CONNECTED', at: 1, participants: [you] },
    ]);
    expect(live).toMatchObject({ phase: 'live', mic: true, camera: false });
  });

  it('returns the same object for events that do not apply', () => {
    const online = run([{ type: 'CHECK_DEVICES' }, { type: 'GO_ONLINE' }]);
    for (const event of [
      { type: 'ACCEPT' },
      { type: 'CONNECTED', at: 1, participants: [] },
      { type: 'SET_MIC', on: false },
      { type: 'HANG_UP', at: 1 },
      { type: 'RATED' },
      { type: 'CONNECTION_LOST' },
    ] satisfies CallEvent[]) {
      expect(transition(online, event)).toBe(online);
    }
  });

  it('does not take a second call while one is ringing or live', () => {
    const other = { ...call, id: 'R-2' };
    const ringing = run(toLive.slice(0, 3));
    expect(transition(ringing, { type: 'INCOMING', call: other, at: 5 })).toBe(ringing);
    const live = run(toLive);
    expect(transition(live, { type: 'INCOMING', call: other, at: 5 })).toBe(live);
  });

  it('cannot go offline in the middle of a call', () => {
    const live = run(toLive);
    expect(transition(live, { type: 'GO_OFFLINE' })).toBe(live);
  });

  it('goes back online when a call is declined, missed or cancelled while connecting', () => {
    const ringing = run(toLive.slice(0, 3));
    expect(transition(ringing, { type: 'DECLINE' }).phase).toBe('online');
    expect(transition(ringing, { type: 'MISSED' }).phase).toBe('online');
    expect(run([...toLive.slice(0, 4), { type: 'HANG_UP', at: 2_000 }]).phase).toBe('online');
  });

  it('mirrors the microphone and camera onto the local participant', () => {
    const state = run([...toLive, { type: 'SET_MIC', on: false }, { type: 'SET_CAMERA', on: false }]);
    expect(state).toMatchObject({ mic: false, camera: false });
    expect(state.phase === 'live' && state.participants.find((p) => p.you)).toMatchObject({ mic: false, camera: false });
    expect(state.phase === 'live' && state.participants.find((p) => !p.you)).toMatchObject({ mic: true, camera: true });
  });

  it('adds, updates and removes participants, and ignores a duplicate join', () => {
    const client: Participant = { id: 'client', name: 'Luz Santos', role: 'Joined by phone', mic: true, camera: false, speaking: false };
    let state = run([...toLive, { type: 'PARTICIPANT_JOINED', participant: client }]);
    expect(transition(state, { type: 'PARTICIPANT_JOINED', participant: client })).toBe(state);
    state = transition(state, { type: 'PARTICIPANT_CHANGED', id: 'client', patch: { speaking: true } });
    expect(state.phase === 'live' && state.participants.at(-1)).toMatchObject({ id: 'client', speaking: true });
    state = transition(state, { type: 'PARTICIPANT_LEFT', id: 'client' });
    expect(state.phase === 'live' && state.participants.map((p) => p.id)).toEqual(['you', 'caller']);
  });

  it('keeps the call through a reconnect and can end from it', () => {
    const reconnecting = run([...toLive, { type: 'CONNECTION_LOST' }]);
    expect(hasActiveCall(reconnecting)).toBe(true);
    expect(transition(reconnecting, { type: 'HANG_UP', at: 20_000 }).phase).toBe('ended');
  });

  it('resets from any phase', () => {
    expect(run([...toLive, { type: 'RESET' }])).toBe(initialCallState);
    expect(transition(initialCallState, { type: 'RESET' })).toBe(initialCallState);
  });
});
