import type { CSSProperties } from 'react';

import { Avatar } from '@/ui/bits';
import { Icon } from '@/ui/icon';

import type { Participant } from '../machine';
import styles from './call.module.css';

/** A stable hue per person, so each fake feed looks different. */
const hueFor = (id: string) => 120 + ([...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 8) * 14;

export function VideoTile({ participant }: { participant: Pick<Participant, 'id' | 'name' | 'you' | 'mic' | 'camera' | 'speaking'> }) {
  const { id, name, you, mic, camera, speaking } = participant;
  return (
    <div className={styles.tile} data-testid="video-tile" data-speaking={speaking && mic}>
      {camera ? (
        <div className={styles.feed} style={{ '--hue': hueFor(id) } as CSSProperties} />
      ) : (
        <Avatar name={name} size="4.5rem" />
      )}
      <p className={styles.tileLabel}>
        {!mic && <Icon name="micOff" size={14} />}
        <span>
          {you ? 'You' : name}
          {!mic && <span className="sr-only"> (muted)</span>}
          {!camera && <span className="sr-only"> (camera off)</span>}
        </span>
      </p>
    </div>
  );
}
