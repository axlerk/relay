import type { ComponentProps, ReactNode } from 'react';

import styles from './choice.module.css';
import { cx } from './cx';

type SegmentedProps<T extends string> = {
  name: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  className?: string;
};

/**
 * A radio group drawn as a segmented track. Native radios give arrow-key
 * movement and form participation for free. Put it inside a `FieldGroup`.
 */
export function Segmented<T extends string>({ name, options, value, defaultValue, onChange, className }: SegmentedProps<T>) {
  return (
    <div className={cx(styles.segments, className)}>
      {options.map((option) => (
        <label key={option.value} className={styles.segment}>
          <input
            type="radio"
            className={styles.input}
            name={name}
            value={option.value}
            checked={value === undefined ? undefined : value === option.value}
            defaultChecked={defaultValue === undefined ? undefined : defaultValue === option.value}
            onChange={onChange ? () => onChange(option.value) : undefined}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}

export function Chips({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cx(styles.chips, className)} {...rest} />;
}

type ChipProps = Omit<ComponentProps<'input'>, 'type' | 'className'> & {
  type?: 'checkbox' | 'radio';
  count?: number;
  children: ReactNode;
};

/** A checkbox (or radio) drawn as a pill, with an optional count. */
export function Chip({ type = 'checkbox', count, children, ...rest }: ChipProps) {
  return (
    <label className={styles.chip}>
      <input type={type} className={styles.input} {...rest} />
      {children}
      {count !== undefined && <span className={styles.count}>{count.toLocaleString('en-US')}</span>}
    </label>
  );
}

export function Switch({ children, ...rest }: Omit<ComponentProps<'input'>, 'type' | 'className' | 'role'>) {
  return (
    <label className={styles.switch}>
      <input type="checkbox" role="switch" className={styles.switchInput} {...rest} />
      {children}
    </label>
  );
}
