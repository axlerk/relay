/** Two soft tones on a loop, synthesised so the project ships no audio file. */
export function createRingtone() {
  let context: AudioContext | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;

  function ring() {
    context ??= new AudioContext();
    for (const [index, frequency] of [587, 784].entries()) {
      const start = context.currentTime + index * 0.22;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.45);
    }
  }

  return {
    start() {
      ring();
      timer = setInterval(ring, 1800);
    },
    stop() {
      clearInterval(timer);
      timer = undefined;
      // Closing drops tones already scheduled and frees the audio device.
      void context?.close();
      context = undefined;
    },
  };
}
