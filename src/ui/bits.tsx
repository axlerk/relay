import type { CSSProperties, ReactNode } from 'react';

import styles from './bits.module.css';
import { cx } from './cx';

type Tone = 'neutral' | 'good' | 'bad' | 'warn';

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cx(styles.badge, tone !== 'neutral' && styles[tone])}>{children}</span>;
}

function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? (words.at(-1)?.[0] ?? '') : '')).toUpperCase();
}

/** Initials only: the name is always printed next to it, so it is decorative. */
export function Avatar({ name, size }: { name: string; size?: string }) {
  return (
    <span className={styles.avatar} style={size ? ({ '--avatar': size } as CSSProperties) : undefined} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/** A placeholder with the size of what it stands for, so nothing shifts. */
export function Skeleton({ width = '100%', height = '1em' }: { width?: string; height?: string }) {
  return <span className={styles.skeleton} style={{ inlineSize: width, blockSize: height }} />;
}

export function StatTile({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className={styles.tile}>
      <dt className={styles.tileLabel}>{label}</dt>
      <dd className={styles.tileValue}>{value}</dd>
      {hint !== undefined && <dd className={styles.tileHint}>{hint}</dd>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <p className={styles.emptyTitle}>{title}</p>
      {children}
    </div>
  );
}

/**
 * A status line. It is always mounted, so a screen reader hears the text when
 * it changes; use it for results of an action, never for per-keystroke text.
 */
export function Notice({ tone = 'good', children }: { tone?: 'good' | 'bad'; children?: ReactNode }) {
  return (
    <p role={tone === 'bad' ? 'alert' : 'status'} className={cx(styles.notice, tone === 'bad' && styles.noticeBad)}>
      {children}
    </p>
  );
}
