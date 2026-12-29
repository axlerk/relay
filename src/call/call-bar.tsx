'use client';

import { Button, ButtonLink } from '@/ui/button';
import { Icon } from '@/ui/icon';

import styles from './call-bar.module.css';
import { hasActiveCall } from './machine';
import type { CallState } from './machine';
import { callStore, useCallState } from './store';

const COPY: Record<'offline' | 'checking' | 'online' | 'ringing' | 'busy', { title: string; hint: string }> = {
  offline: { title: 'You are offline', hint: 'Go online to receive calls.' },
  checking: { title: 'Checking your devices', hint: 'One moment.' },
  online: { title: 'You are online', hint: 'Waiting for the next call. Keep this tab open.' },
  ringing: { title: 'Incoming call', hint: 'Accept or decline it.' },
  busy: { title: 'On a call', hint: 'New calls wait until you finish.' },
};

function barPhase(state: CallState) {
  if (state.phase === 'offline' || state.phase === 'checking' || state.phase === 'online' || state.phase === 'ringing') {
    return state.phase;
  }
  return 'busy';
}

/** The interpreter's availability. Light on purpose: it only reads the store. */
export function CallBar() {
  const state = useCallState();
  const phase = barPhase(state);
  const copy = COPY[phase];

  async function goOffline() {
    const { getController } = await import('./kit/controller');
    getController().goOffline();
  }

  return (
    <section className={styles.bar} data-phase={phase} aria-label="Availability">
      <div className={styles.status}>
        <span className={styles.dot} aria-hidden="true" />
        <div role="status">
          <p className={styles.title}>{copy.title}</p>
          <p className={styles.hint}>{copy.hint}</p>
        </div>
      </div>
      {phase === 'online' ? (
        <Button onClick={goOffline}>Go offline</Button>
      ) : hasActiveCall(state) ? (
        <ButtonLink href="/interpreter/call" variant="primary">
          <Icon name="video" />
          Return to call
        </ButtonLink>
      ) : phase === 'busy' || phase === 'ringing' ? null : (
        <Button
          variant="primary"
          disabled={phase === 'checking'}
          onClick={() => callStore.dispatch({ type: 'CHECK_DEVICES' })}
        >
          Go online
        </Button>
      )}
    </section>
  );
}
