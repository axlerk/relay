'use client';

import { useEffect, useState } from 'react';

import { formatClock } from '@/lib/format';

/** Elapsed time since `since`. It is not a live region: nobody wants a second-by-second readout. */
export function CallTimer({ since, className }: { since: number; className?: string }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [since]);
  return (
    <time className={className} aria-label="Call length">
      {formatClock((now - since) / 1000)}
    </time>
  );
}
