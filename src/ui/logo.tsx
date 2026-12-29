import { cx } from './cx';
import styles from './logo.module.css';

export function Logo({ wordClassName }: { wordClassName?: string }) {
  return (
    <span className={styles.logo}>
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">
        <rect width="32" height="32" rx="8" className={styles.tile} />
        <path
          d="M9 21c2.5-7 6-10 10-10M9 21h6M19 11h4M19 11v4"
          fill="none"
          className={styles.mark}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={cx(styles.word, wordClassName)}>Relay</span>
    </span>
  );
}
