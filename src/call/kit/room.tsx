'use client';

import { useState } from 'react';

import { Avatar, Badge } from '@/ui/bits';
import { Button } from '@/ui/button';
import { Icon } from '@/ui/icon';

import { CallTimer } from '../call-timer';
import type { CallState } from '../machine';
import styles from './call.module.css';
import { getController } from './controller';
import { VideoTile } from './video-tile';

type RoomState = Extract<CallState, { phase: 'connecting' | 'live' | 'reconnecting' }>;

export default function Room({ state }: { state: RoomState }) {
  const controller = getController();
  const [peopleOpen, setPeopleOpen] = useState(true);
  const { call } = state;
  const live = state.phase !== 'connecting';

  return (
    <section className={styles.stage} data-phase={state.phase} aria-label={`Call with ${call.caller}`}>
      <header className={styles.roomHeader}>
        <div>
          <h1 className={styles.roomTitle}>{call.caller}</h1>
          <p className={styles.roomMeta}>
            {call.account} · {call.language} ↔ English
          </p>
        </div>
        <div className={styles.roomAside}>
          {call.emergency && <Badge tone="bad">Emergency</Badge>}
          {live && <CallTimer since={state.startedAt} className={styles.timer} />}
        </div>
      </header>

      <p className={styles.banner} role="status">
        {state.phase === 'reconnecting' && (
          <>
            <Icon name="wifiOff" size={16} />
            Connection lost. Reconnecting…
          </>
        )}
      </p>

      {live ? (
        <div className={styles.body} data-people={peopleOpen}>
          <div className={styles.gallery}>
            {state.participants.map((participant) => (
              <VideoTile key={participant.id} participant={participant} />
            ))}
          </div>
          {peopleOpen && (
            <aside id="call-people" className={styles.people} aria-labelledby="call-people-title">
              <h2 id="call-people-title" className={styles.peopleTitle}>
                In this call ({state.participants.length})
              </h2>
              <ul role="list" className={styles.peopleList}>
                {state.participants.map((participant) => (
                  <li key={participant.id} className={styles.person}>
                    <Avatar name={participant.name} />
                    <span className={styles.personText}>
                      <span className={styles.personName}>
                        {participant.name}
                        {participant.you && ' (you)'}
                      </span>
                      <span className={styles.personRole}>{participant.role}</span>
                    </span>
                    <Icon name={participant.mic ? 'mic' : 'micOff'} size={16} className={participant.mic ? undefined : styles.muted} />
                    <span className="sr-only">{participant.mic ? 'Microphone on' : 'Muted'}</span>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>
      ) : (
        <div className={styles.centre} role="status">
          <Avatar name={call.caller} size="4.5rem" />
          <p>Connecting to {call.caller}…</p>
        </div>
      )}

      <div className={styles.controls} role="group" aria-label="Call controls">
        {live && (
          <>
            <Button round aria-pressed={state.mic} onClick={() => controller.setMic(!state.mic)}>
              <Icon name={state.mic ? 'mic' : 'micOff'} />
              <span className={styles.controlLabel}>Microphone</span>
            </Button>
            <Button round aria-pressed={state.camera} onClick={() => controller.setCamera(!state.camera)}>
              <Icon name={state.camera ? 'camera' : 'cameraOff'} />
              <span className={styles.controlLabel}>Camera</span>
            </Button>
            <Button
              round
              aria-expanded={peopleOpen}
              aria-controls={peopleOpen ? 'call-people' : undefined}
              onClick={() => setPeopleOpen(!peopleOpen)}
            >
              <Icon name="people" />
              <span className={styles.controlLabel}>People</span>
            </Button>
            <Button round disabled={state.phase === 'reconnecting'} onClick={controller.dropConnection}>
              <Icon name="wifiOff" />
              <span className={styles.controlLabel}>Drop network (demo)</span>
            </Button>
          </>
        )}
        <Button round variant="danger" onClick={controller.hangUp}>
          <Icon name="hangup" />
          {live ? 'End call' : 'Cancel'}
        </Button>
      </div>
    </section>
  );
}
