import { cloneElement, useId } from 'react';
import type { ComponentProps, ReactElement, ReactNode } from 'react';

import { cx } from './cx';
import styles from './field.module.css';

type ControlProps = {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
};

type FieldProps = {
  label: string;
  /** Visually hide the label (it stays the accessible name). */
  hideLabel?: boolean;
  description?: ReactNode;
  error?: string;
  optional?: boolean;
  className?: string;
  /** Exactly one control. Field gives it an id and the aria wiring. */
  children: ReactElement<ControlProps>;
};

/**
 * Owns the anatomy of a form field: label, optional marker, description and
 * error, and connects them to the control with `htmlFor`, `aria-describedby`
 * and `aria-invalid`. Controls stay plain; nothing has to remember the wiring.
 */
export function Field({ label, hideLabel, description, error, optional, className, children }: FieldProps) {
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = `${id}-error`;
  const describedBy = [descriptionId, error ? errorId : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cx(styles.field, className)}>
      <label htmlFor={id} className={cx(styles.label, hideLabel && 'sr-only')}>
        {label}
        {optional && <span className={styles.optional}> (optional)</span>}
      </label>
      {cloneElement(children, { id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {description && (
        <p id={descriptionId} className={styles.description}>
          {description}
        </p>
      )}
      <p id={errorId} className={styles.error}>
        {error}
      </p>
    </div>
  );
}

type FieldGroupProps = {
  legend: string;
  description?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
};

/** The same anatomy for a set of controls (radios, checkbox chips). */
export function FieldGroup({ legend, description, error, className, children }: FieldGroupProps) {
  const id = useId();
  const describedBy = [description && `${id}-description`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <fieldset className={cx(styles.field, className)} aria-describedby={describedBy || undefined} data-invalid={error ? '' : undefined}>
      <legend className={styles.label}>{legend}</legend>
      {children}
      {description && (
        <p id={`${id}-description`} className={styles.description}>
          {description}
        </p>
      )}
      <p id={`${id}-error`} className={styles.error}>
        {error}
      </p>
    </fieldset>
  );
}

export function Input({ className, ...rest }: ComponentProps<'input'>) {
  return <input className={cx(styles.control, className)} {...rest} />;
}

export function Select({ className, ...rest }: ComponentProps<'select'>) {
  return <select className={cx(styles.control, className)} {...rest} />;
}

/** An input with a leading mark such as "$", "%" or a search icon. */
export function AffixInput({ mark, id, ...rest }: ComponentProps<'input'> & { mark: ReactNode }) {
  return (
    <span className={styles.affix}>
      <span className={styles.affixMark} aria-hidden="true">
        {mark}
      </span>
      <Input id={id} {...rest} />
    </span>
  );
}
