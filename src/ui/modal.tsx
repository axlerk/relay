'use client';

import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

import { Button } from './button';
import { cx } from './cx';
import { Icon } from './icon';
import styles from './modal.module.css';

type ModalProps = {
  open: boolean;
  /** Called for Escape, the backdrop and the close button. */
  onClose: () => void;
  title: string;
  variant?: 'dialog' | 'drawer';
  /** Hide the close button for decisions that need an explicit answer. */
  dismissible?: boolean;
  footer?: ReactNode;
  children: ReactNode;
};

/**
 * Dialog and drawer on the native `<dialog>` element. `showModal()` gives the
 * focus trap, Escape, the top layer and an inert page behind it; focus goes
 * back to the opener when it closes. This component only syncs `open`.
 * Mark a control with `data-autofocus` to give it the initial focus.
 */
export function Modal({ open, onClose, title, variant = 'dialog', dismissible = true, footer, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // showModal() focuses the first control; a dialog can name a better one.
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={cx(styles.modal, styles[variant])}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Keep React in charge of `open`; a blocked dialog ignores Escape.
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        if (dismissible && event.target === ref.current) onClose();
      }}
    >
      <div className={styles.inner}>
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {dismissible && (
            <Button variant="ghost" size="small" iconOnly aria-label="Close" onClick={onClose}>
              <Icon name="close" />
            </Button>
          )}
        </header>
        <div className={styles.body}>{children}</div>
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </div>
    </dialog>
  );
}
