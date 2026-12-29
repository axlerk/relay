import type { Language, Modality } from '@/data/calls';

export type CallInfo = {
  id: string;
  caller: string;
  account: string;
  language: Language;
  modality: Modality;
  emergency: boolean;
};

export type Participant = {
  id: string;
  name: string;
  role: string;
  you?: boolean;
  mic: boolean;
  camera: boolean;
  speaking: boolean;
};

type InCall = {
  call: CallInfo;
  /** When the incoming call was offered, to report the caller's wait. */
  offeredAt: number;
  startedAt: number;
  participants: Participant[];
  mic: boolean;
  camera: boolean;
};

/**
 * Every state the interpreter's call can be in. The data each state needs
 * lives on that state, so "a timer without a call" cannot be represented.
 */
export type CallState =
  | { phase: 'offline' }
  | { phase: 'checking' }
  | { phase: 'online' }
  | { phase: 'ringing'; call: CallInfo; offeredAt: number }
  | { phase: 'connecting'; call: CallInfo; offeredAt: number }
  | ({ phase: 'live' } & InCall)
  | ({ phase: 'reconnecting' } & InCall)
  | { phase: 'ended'; call: CallInfo; offeredAt: number; waitSec: number; durationSec: number };

export type CallEvent =
  | { type: 'CHECK_DEVICES' }
  | { type: 'CANCEL_CHECK' }
  | { type: 'GO_ONLINE' }
  | { type: 'GO_OFFLINE' }
  | { type: 'INCOMING'; call: CallInfo; at: number }
  | { type: 'ACCEPT' }
  | { type: 'DECLINE' }
  | { type: 'MISSED' }
  | { type: 'CONNECTED'; at: number; participants: Participant[] }
  | { type: 'PARTICIPANT_JOINED'; participant: Participant }
  | { type: 'PARTICIPANT_LEFT'; id: string }
  | { type: 'PARTICIPANT_CHANGED'; id: string; patch: Partial<Pick<Participant, 'mic' | 'camera' | 'speaking'>> }
  | { type: 'SET_MIC'; on: boolean }
  | { type: 'SET_CAMERA'; on: boolean }
  | { type: 'CONNECTION_LOST' }
  | { type: 'CONNECTION_RESTORED' }
  | { type: 'HANG_UP'; at: number }
  | { type: 'RATED' }
  /** Sign-out or leaving the interpreter area: drop everything. */
  | { type: 'RESET' };

export const initialCallState: CallState = { phase: 'offline' };

const inCall = (state: CallState): state is Extract<CallState, { phase: 'live' | 'reconnecting' }> =>
  state.phase === 'live' || state.phase === 'reconnecting';

function updateParticipants(
  state: Extract<CallState, { phase: 'live' | 'reconnecting' }>,
  update: (participants: Participant[]) => Participant[],
): CallState {
  return { ...state, participants: update(state.participants) };
}

/**
 * The only place call state changes. An event that makes no sense in the
 * current phase returns the same object, so late events from the media engine
 * (a participant update after hang-up) are ignored rather than guarded
 * against at every call site.
 */
export function transition(state: CallState, event: CallEvent): CallState {
  switch (event.type) {
    case 'CHECK_DEVICES':
      return state.phase === 'offline' ? { phase: 'checking' } : state;
    case 'CANCEL_CHECK':
      return state.phase === 'checking' ? { phase: 'offline' } : state;
    case 'GO_ONLINE':
      return state.phase === 'checking' ? { phase: 'online' } : state;
    case 'GO_OFFLINE':
      return state.phase === 'online' ? { phase: 'offline' } : state;

    case 'INCOMING':
      return state.phase === 'online' ? { phase: 'ringing', call: event.call, offeredAt: event.at } : state;
    case 'ACCEPT':
      return state.phase === 'ringing' ? { ...state, phase: 'connecting' } : state;
    case 'DECLINE':
    case 'MISSED':
      return state.phase === 'ringing' ? { phase: 'online' } : state;

    case 'CONNECTED':
      return state.phase === 'connecting'
        ? {
            phase: 'live',
            call: state.call,
            offeredAt: state.offeredAt,
            startedAt: event.at,
            participants: event.participants,
            mic: true,
            camera: state.call.modality === 'video',
          }
        : state;

    case 'PARTICIPANT_JOINED':
      return inCall(state) && !state.participants.some((p) => p.id === event.participant.id)
        ? updateParticipants(state, (list) => [...list, event.participant])
        : state;
    case 'PARTICIPANT_LEFT':
      return inCall(state) ? updateParticipants(state, (list) => list.filter((p) => p.id !== event.id)) : state;
    case 'PARTICIPANT_CHANGED':
      return inCall(state)
        ? updateParticipants(state, (list) => list.map((p) => (p.id === event.id ? { ...p, ...event.patch } : p)))
        : state;

    case 'SET_MIC':
      return inCall(state)
        ? { ...state, mic: event.on, participants: state.participants.map((p) => (p.you ? { ...p, mic: event.on } : p)) }
        : state;
    case 'SET_CAMERA':
      return inCall(state)
        ? {
            ...state,
            camera: event.on,
            participants: state.participants.map((p) => (p.you ? { ...p, camera: event.on } : p)),
          }
        : state;

    case 'CONNECTION_LOST':
      return state.phase === 'live' ? { ...state, phase: 'reconnecting' } : state;
    case 'CONNECTION_RESTORED':
      return state.phase === 'reconnecting' ? { ...state, phase: 'live' } : state;

    case 'HANG_UP':
      if (state.phase === 'connecting') return { phase: 'online' };
      return inCall(state)
        ? {
            phase: 'ended',
            call: state.call,
            offeredAt: state.offeredAt,
            waitSec: Math.max(0, Math.round((state.startedAt - state.offeredAt) / 1000)),
            durationSec: Math.max(0, Math.round((event.at - state.startedAt) / 1000)),
          }
        : state;
    case 'RATED':
      return state.phase === 'ended' ? { phase: 'online' } : state;
    case 'RESET':
      return state.phase === 'offline' ? state : initialCallState;
  }
}

/** True while there is a call the interpreter can return to. */
export const hasActiveCall = (state: CallState) =>
  state.phase === 'connecting' || state.phase === 'live' || state.phase === 'reconnecting';
