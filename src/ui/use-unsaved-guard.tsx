'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Button } from './button';
import { Modal } from './modal';

/**
 * Asks before unsaved work is lost. Reloads and tab closes get the browser's
 * own prompt; clicks on in-app links are held and confirmed in a dialog, and
 * so is anything the caller passes to `ask`. (Browser back is not
 * intercepted: the App Router has no hook for it.)
 */
export function useUnsavedGuard(dirty: boolean) {
  const router = useRouter();
  // What to do once the user agrees to lose the changes.
  const [pending, setPending] = useState<(() => void) | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || link.hasAttribute('download')) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      event.preventDefault();
      setPending(() => () => router.push(url.pathname + url.search));
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty, router]);

  const stay = () => setPending(null);

  return {
    /** Runs the action now, or after the user confirms when there are unsaved changes. */
    ask(action: () => void) {
      if (dirty) setPending(() => action);
      else action();
    },
    dialog: (
      <Modal
        open={pending !== null}
        onClose={stay}
        title="Discard unsaved changes?"
        footer={
          <>
            <Button onClick={stay}>Keep editing</Button>
            <Button
              variant="danger"
              onClick={() => {
                setPending(null);
                pending?.();
              }}
            >
              Discard changes
            </Button>
          </>
        }
      >
        <p>Your changes to these rates have not been saved.</p>
      </Modal>
    ),
  };
}
