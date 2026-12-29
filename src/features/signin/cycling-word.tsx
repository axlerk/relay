'use client';

import { useEffect, useState } from 'react';

import { usePageActive } from '@/ui/use-page-active';

import styles from './signin.module.css';

const INTERVAL = 2600;

/**
 * Shows one word of a list at a time. The words are stacked in one line box
 * and move with `translate` and `opacity` only, so a change never causes
 * layout. Screen readers get the first word once; the rest is decoration.
 */
export function CyclingWord({ words }: { words: readonly string[] }) {
  const [index, setIndex] = useState(0);
  const active = usePageActive();

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % words.length), INTERVAL);
    return () => clearInterval(timer);
  }, [active, words.length]);

  const previous = (index - 1 + words.length) % words.length;

  return (
    <span className={styles.cycle}>
      <span className="sr-only">{words[0]}</span>
      {words.map((word, i) => (
        <span
          key={word}
          aria-hidden="true"
          className={styles.word}
          data-state={i === index ? 'current' : i === previous ? 'previous' : 'next'}
        >
          {word}
        </span>
      ))}
    </span>
  );
}

/** Pauses the backdrop's animations while the tab is hidden. */
export function Backdrop() {
  const active = usePageActive();
  return (
    <div className={styles.backdrop} data-paused={!active} aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}
