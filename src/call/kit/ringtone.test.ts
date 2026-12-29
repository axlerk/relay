import { afterEach, expect, it, vi } from 'vitest';

import { createRingtone } from './ringtone';

afterEach(() => void vi.unstubAllGlobals());

it('closes its audio context when the ringing stops, and opens a new one next time', () => {
  const close = vi.fn();
  const node = () => ({ connect: (next: unknown) => next, start: vi.fn(), stop: vi.fn(), frequency: { value: 0 }, gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() } });
  const AudioContext = vi.fn(function () {
    return { currentTime: 0, destination: {}, createOscillator: node, createGain: node, close };
  });
  vi.stubGlobal('AudioContext', AudioContext);
  vi.useFakeTimers();

  const ringtone = createRingtone();
  ringtone.start();
  ringtone.stop();
  expect(close).toHaveBeenCalledTimes(1);

  ringtone.start();
  ringtone.stop();
  expect(AudioContext).toHaveBeenCalledTimes(2);
  expect(close).toHaveBeenCalledTimes(2);
  vi.useRealTimers();
});
