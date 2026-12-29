'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { ReactNode } from 'react';

import { Modal } from '@/ui/modal';

type CallDrawerProps = { title: string; closeHref: string; returnFocusTo: string; children: ReactNode };

/**
 * The drawer is open because the URL says so (`?call=`), which makes it
 * linkable and puts it on the back button. Closing is a navigation.
 */
export function CallDrawer({ title, closeHref, returnFocusTo, children }: CallDrawerProps) {
  const router = useRouter();

  // The row link that opened it gets focus back when it goes away.
  useEffect(() => () => document.getElementById(returnFocusTo)?.focus(), [returnFocusTo]);

  return (
    <Modal open variant="drawer" title={title} onClose={() => router.replace(closeHref, { scroll: false })}>
      {children}
    </Modal>
  );
}
