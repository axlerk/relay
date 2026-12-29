import type { CallInfo, Participant } from './machine';

export type EngineEvent =
  | { type: 'incoming'; call: CallInfo }
  | { type: 'missed'; callId: string }
  | { type: 'connected'; participants: Participant[] }
  | { type: 'participant-joined'; participant: Participant }
  | { type: 'participant-left'; id: string }
  | { type: 'participant-changed'; id: string; patch: Partial<Pick<Participant, 'mic' | 'camera' | 'speaking'>> }
  | { type: 'connection-lost' }
  | { type: 'connection-restored' };

/**
 * What the app needs from a media SDK, and nothing more. The UI and the state
 * machine depend on this interface only; `kit/mock-engine.ts` implements it
 * with timers, and an adapter over a real media SDK would implement the same
 * eight members.
 */
export interface MediaEngine {
  /** Start receiving call offers. */
  goOnline(): void;
  goOffline(): void;
  accept(callId: string): void;
  decline(callId: string): void;
  setMic(on: boolean): void;
  setCamera(on: boolean): void;
  hangUp(): void;
  subscribe(listener: (event: EngineEvent) => void): () => void;
}
