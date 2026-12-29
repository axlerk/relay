'use client';

import dynamic from 'next/dynamic';

import { EmptyState, Skeleton } from '@/ui/bits';
import { ButtonLink } from '@/ui/button';

import { hasActiveCall } from './machine';
import { useCallState } from './store';

const Room = dynamic(() => import('./kit/room'), {
  ssr: false,
  loading: () => <Skeleton height="min(48rem, calc(100dvh - 9rem))" />,
});

/** The room page's content: the call if there is one, a way back if not. */
export function RoomSlot() {
  const state = useCallState();
  if (hasActiveCall(state)) return <Room state={state} />;
  return (
    <EmptyState title="No call in progress">
      <p>Go online from Home and the next call will open here.</p>
      <ButtonLink href="/interpreter" variant="primary">
        Go to Home
      </ButtonLink>
    </EmptyState>
  );
}
