'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';

import { recordCall } from '@/features/call/actions';
import { formatDuration } from '@/lib/format';
import { Avatar, Notice } from '@/ui/bits';
import { Button } from '@/ui/button';
import { Switch } from '@/ui/choice';
import { Field, Select } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Modal } from '@/ui/modal';

import { CallTimer } from '../call-timer';
import type { CallInfo, CallState } from '../machine';
import { useCallState } from '../store';
import styles from './call.module.css';
import { getController } from './controller';
import type { CallController } from './controller';
import { createRingtone } from './ringtone';
import { VideoTile } from './video-tile';

const ROOM_PATH = '/interpreter/call';

/** Preferences for this tab; the device check sets them. */
const preferences = { ringtone: false };

function DeviceCheck({ name, controller }: { name: string; controller: CallController }) {
  const [camera, setCamera] = useState(true);
  return (
    <Modal
      open
      onClose={controller.cancelCheck}
      title="Check your devices"
      footer={
        <>
          <Button onClick={controller.cancelCheck}>Cancel</Button>
          <Button variant="primary" onClick={controller.goOnline}>
            Go online
          </Button>
        </>
      }
    >
      <div className={styles.check}>
        <div className={styles.checkTile}>
          <VideoTile participant={{ id: 'you', name, you: true, mic: true, camera, speaking: false }} />
        </div>
        <div className={styles.checkRow}>
          <Field label="Camera">
            <Select defaultValue="built-in">
              <option value="built-in">Built-in camera (mock)</option>
              <option value="external">Desk camera (mock)</option>
            </Select>
          </Field>
          <Field label="Microphone" description={<span className={styles.meter} aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</span>}>
            <Select defaultValue="headset">
              <option value="headset">Headset microphone (mock)</option>
              <option value="built-in">Built-in microphone (mock)</option>
            </Select>
          </Field>
        </div>
        <Switch checked={camera} onChange={(event) => setCamera(event.target.checked)}>
          Show my camera preview
        </Switch>
        <Switch defaultChecked={preferences.ringtone}
          onChange={(event) => {
            preferences.ringtone = event.target.checked;
          }}>
          Play a ringtone for incoming calls
        </Switch>
        <p className={styles.small}>
          This demo runs on a mock media engine. Your real camera and microphone are never requested.
        </p>
      </div>
    </Modal>
  );
}

function IncomingCall({ call, controller }: { call: CallInfo; controller: CallController }) {
  const router = useRouter();

  useEffect(() => {
    if (!preferences.ringtone) return;
    const ringtone = createRingtone();
    ringtone.start();
    return ringtone.stop;
  }, []);

  function accept() {
    controller.accept();
    router.push(ROOM_PATH);
  }

  return (
    <Modal open onClose={controller.decline} dismissible={false} title="Incoming call">
      <div className={styles.incoming}>
        <Avatar name={call.caller} size="4rem" />
        <p className={styles.incomingName}>{call.caller}</p>
        <p className={styles.small}>{call.account}</p>
        <ul role="list" className={styles.facts}>
          {call.emergency && (
            <li className={`${styles.fact} ${styles.emergency}`}>
              <Icon name="alert" size={16} />
              Emergency
            </li>
          )}
          <li className={styles.fact}>
            <Icon name={call.modality === 'video' ? 'video' : 'phone'} size={16} />
            {call.modality === 'video' ? 'Video' : 'Audio'}
          </li>
          <li className={styles.fact}>{call.language} ↔ English</li>
        </ul>
      </div>
      <div className={styles.answer}>
        <Button onClick={controller.decline}>Decline</Button>
        <Button variant="primary" onClick={accept} data-autofocus>
          <Icon name="phone" />
          Accept
        </Button>
      </div>
    </Modal>
  );
}

function RateCall({ state, controller }: { state: Extract<CallState, { phase: 'ended' }>; controller: CallController }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();

  function save(rating: number | null) {
    startSaving(async () => {
      const { call, offeredAt, durationSec, waitSec } = state;
      const result = await recordCall({
        id: call.id,
        account: call.account,
        caller: call.caller,
        language: call.language,
        modality: call.modality,
        // The log's start is the request; wait and length count from there.
        startedAt: offeredAt,
        durationSec,
        waitSec,
        rating,
      });
      if (!result.ok) return setFailed(true);
      controller.finishRating();
      router.push('/interpreter/logs');
    });
  }

  return (
    <Modal open onClose={() => save(null)} dismissible={false} title="How was the call?">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const rating = new FormData(event.currentTarget).get('rating');
          save(rating ? Number(rating) : null);
        }}
      >
        <p className={styles.small}>
          With {state.call.caller}, {state.call.account}. Your rating covers sound and picture, not the people.
        </p>
        <dl className={styles.summary}>
          <div>
            <dt>Length</dt>
            <dd>{formatDuration(state.durationSec)}</dd>
          </div>
          <div>
            <dt>Language</dt>
            <dd>{state.call.language}</dd>
          </div>
        </dl>
        <fieldset className={styles.stars}>
          <legend className="sr-only">Call quality</legend>
          {[5, 4, 3, 2, 1].map((value) => (
            <label key={value} className={styles.star}>
              <input type="radio" name="rating" value={value} />
              <Icon name="star" size={28} />
              <span className="sr-only">
                {value} {value === 1 ? 'star' : 'stars'}
              </span>
            </label>
          ))}
        </fieldset>
        <Notice tone="bad">{failed ? 'The call was not saved. Try again.' : null}</Notice>
        <div className={styles.answer}>
          <Button disabled={saving} onClick={() => save(null)}>
            Skip
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save to call log'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** The call, docked, on every page except the room itself. */
function MiniCall({ state, controller }: { state: Extract<CallState, { phase: 'connecting' | 'live' | 'reconnecting' }>; controller: CallController }) {
  const live = state.phase !== 'connecting';
  return (
    <section className={styles.mini} aria-label="Current call">
      <Link href={ROOM_PATH} className={styles.miniLink}>
        <Avatar name={state.call.caller} />
        <span className={styles.miniText}>
          <span className={styles.miniName}>{state.call.caller}</span>
          <span className={styles.miniMeta}>
            {state.phase === 'connecting' && 'Connecting…'}
            {state.phase === 'reconnecting' && 'Reconnecting…'}
            {state.phase === 'live' && <CallTimer since={state.startedAt} />}
            <span className="sr-only"> Return to call</span>
          </span>
        </span>
      </Link>
      {live && (
        <Button
          size="small"
          iconOnly
          round
          aria-label="Microphone"
          aria-pressed={state.mic}
          onClick={() => controller.setMic(!state.mic)}
        >
          <Icon name={state.mic ? 'mic' : 'micOff'} size={18} />
        </Button>
      )}
      <Button variant="danger" size="small" iconOnly round aria-label="End call" onClick={controller.hangUp}>
        <Icon name="hangup" size={18} />
      </Button>
    </section>
  );
}

/** Everything call-related that floats above the pages. Loaded on demand. */
export default function CallOverlays({ name }: { name: string }) {
  const state = useCallState();
  const pathname = usePathname();
  const controller = getController({ name });

  switch (state.phase) {
    case 'checking':
      return <DeviceCheck name={name} controller={controller} />;
    case 'ringing':
      return <IncomingCall key={state.call.id} call={state.call} controller={controller} />;
    case 'ended':
      return <RateCall key={state.call.id} state={state} controller={controller} />;
    case 'connecting':
    case 'live':
    case 'reconnecting':
      return pathname === ROOM_PATH ? null : <MiniCall state={state} controller={controller} />;
    default:
      return null;
  }
}
