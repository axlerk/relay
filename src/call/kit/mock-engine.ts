import type { EngineEvent, MediaEngine } from '../engine';
import type { CallInfo, Participant } from '../machine';

export type MockEngineOptions = {
  /** Milliseconds: online → first offer, accept → connected, and so on. */
  delays?: Partial<typeof DEFAULT_DELAYS>;
  you?: { name: string };
};

const DEFAULT_DELAYS = {
  firstOffer: 3500,
  nextOffer: 12_000,
  ringTimeout: 30_000,
  connect: 1400,
  secondParticipant: 3500,
  speakerChange: 2600,
  reconnect: 3200,
};

/** The offers the mock hands out, in order, then again from the top. */
const SCRIPT: ReadonlyArray<Omit<CallInfo, 'id'> & { client: string }> = [
  { caller: 'Dr. Hana Castillo', account: 'Cedar Valley Hospital', language: 'Spanish', modality: 'video', emergency: false, client: 'Luz Santos' },
  { caller: 'Omar Haddad', account: 'Riverbend Urgent Care', language: 'Spanish', modality: 'audio', emergency: true, client: 'Mateo Reyes' },
  { caller: 'Petra Novak', account: 'Harbor Street Legal Aid', language: 'Spanish', modality: 'video', emergency: false, client: 'Camila Pereira' },
];

/** Extra switches for the demo panel; not part of the SDK contract. */
export type DemoControls = {
  dropConnection(): void;
};

/**
 * A media engine with no media: it plays a script on timers and emits the
 * same events a real SDK adapter would. No camera or microphone is requested.
 */
export function createMockEngine(options: MockEngineOptions = {}): MediaEngine & DemoControls {
  const delays = { ...DEFAULT_DELAYS, ...options.delays };
  const listeners = new Set<(event: EngineEvent) => void>();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let speakerTimer: ReturnType<typeof setInterval> | undefined;
  let offers = 0;
  let online = false;
  let current: { call: CallInfo; client: string; remoteIds: string[] } | undefined;

  const emit = (event: EngineEvent) => {
    for (const listener of listeners) listener(event);
  };
  const later = (ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  };
  const clearTimers = () => {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    clearInterval(speakerTimer);
    speakerTimer = undefined;
  };

  function offer(delay: number) {
    later(delay, () => {
      if (!online || current) return;
      const script = SCRIPT[offers % SCRIPT.length]!;
      offers++;
      const { client, ...info } = script;
      const call: CallInfo = { ...info, id: `R-${Date.now() % 1_000_000_000}` };
      current = { call, client, remoteIds: [] };
      emit({ type: 'incoming', call });
      later(delays.ringTimeout, () => {
        if (current?.call.id !== call.id || current.remoteIds.length) return;
        current = undefined;
        emit({ type: 'missed', callId: call.id });
        offer(delays.nextOffer);
      });
    });
  }

  function startSpeakers() {
    let turn = 0;
    speakerTimer = setInterval(() => {
      const ids = current?.remoteIds ?? [];
      if (ids.length === 0) return;
      const speaking = ids[turn % ids.length]!;
      turn++;
      for (const id of ids) emit({ type: 'participant-changed', id, patch: { speaking: id === speaking } });
    }, delays.speakerChange);
  }

  return {
    goOnline() {
      online = true;
      offer(delays.firstOffer);
    },
    goOffline() {
      online = false;
      current = undefined;
      clearTimers();
    },
    accept(callId) {
      const session = current;
      if (session?.call.id !== callId) return;
      clearTimers();
      const video = session.call.modality === 'video';
      later(delays.connect, () => {
        const you: Participant = {
          id: 'you',
          name: options.you?.name ?? 'You',
          role: 'Interpreter',
          you: true,
          mic: true,
          camera: video,
          speaking: false,
        };
        const caller: Participant = {
          id: 'caller',
          name: session.call.caller,
          role: session.call.account,
          mic: true,
          camera: video,
          speaking: true,
        };
        session.remoteIds = [caller.id];
        emit({ type: 'connected', participants: [you, caller] });
        startSpeakers();
        later(delays.secondParticipant, () => {
          session.remoteIds = [caller.id, 'client'];
          emit({
            type: 'participant-joined',
            participant: { id: 'client', name: session.client, role: 'Joined by phone', mic: true, camera: false, speaking: false },
          });
        });
      });
    },
    decline(callId) {
      if (current?.call.id !== callId) return;
      current = undefined;
      clearTimers();
      if (online) offer(delays.nextOffer);
    },
    // A real engine would enable or disable the local track here.
    setMic() {},
    setCamera() {},
    hangUp() {
      current = undefined;
      clearTimers();
      if (online) offer(delays.nextOffer);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    dropConnection() {
      if (!current?.remoteIds.length) return;
      emit({ type: 'connection-lost' });
      later(delays.reconnect, () => emit({ type: 'connection-restored' }));
    },
  };
}
