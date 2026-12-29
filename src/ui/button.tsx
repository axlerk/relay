import Link from 'next/link';
import type { ComponentProps } from 'react';

import styles from './button.module.css';
import { cx } from './cx';

type Look = {
  variant?: 'secondary' | 'primary' | 'danger' | 'ghost';
  size?: 'medium' | 'small';
  /** Square button holding only an icon. Requires `aria-label`. */
  iconOnly?: boolean;
  round?: boolean;
};

function look({ variant = 'secondary', size = 'medium', iconOnly, round }: Look, extra?: string) {
  return cx(
    styles.button,
    variant !== 'secondary' && styles[variant],
    size === 'small' && styles.small,
    iconOnly && styles.iconOnly,
    round && styles.round,
    extra,
  );
}

type ButtonProps = Look & ComponentProps<'button'>;

/** A real `<button>`. `type` defaults to "button" so it never submits by accident. */
export function Button({ variant, size, iconOnly, round, className, type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={look({ variant, size, iconOnly, round }, className)} {...rest} />;
}

type ButtonLinkProps = Look & ComponentProps<typeof Link>;

/** The same look on a link. Navigation is an `<a>`, never a button inside one. */
export function ButtonLink({ variant, size, iconOnly, round, className, ...rest }: ButtonLinkProps) {
  return <Link className={look({ variant, size, iconOnly, round }, className)} {...rest} />;
}
