import type { Metadata } from 'next';

import { CallBar } from '@/call/call-bar';
import { DATA_ANCHOR, STATUS_LABEL } from '@/data/calls';
import type { CallRecord } from '@/data/calls';
import { summarize } from '@/data/query';
import { callsWithRecorded } from '@/data/recorded-calls';
import { formatCount, formatDateTime, formatDuration } from '@/lib/format';
import { PERSONAS } from '@/lib/roles';
import { requireRole } from '@/lib/session';
import { Badge, StatTile } from '@/ui/bits';
import { ButtonLink } from '@/ui/button';
import { DataTable } from '@/ui/data-table';
import type { Column } from '@/ui/data-table';
import { PageHeader } from '@/ui/shell/app-shell';

import styles from './home.module.css';

export const metadata: Metadata = { title: 'Home' };

const WEEK = 7 * 86_400_000;

const recentColumns: Column<CallRecord>[] = [
  { id: 'started', header: 'Started (UTC)', cell: (call) => formatDateTime(call.startedAt) },
  { id: 'account', header: 'Account', wrap: true, cell: (call) => call.account },
  { id: 'language', header: 'Language', hideBelow: 40, cell: (call) => call.language },
  { id: 'duration', header: 'Length', align: 'end', cell: (call) => (call.durationSec ? formatDuration(call.durationSec) : '—') },
  { id: 'status', header: 'Status', hideBelow: 40, cell: (call) => <Badge tone={call.status === 'completed' ? 'good' : 'warn'}>{STATUS_LABEL[call.status]}</Badge> },
];

export default async function InterpreterHome() {
  const session = await requireRole('interpreter');
  const mine = (await callsWithRecorded()).filter((call) => call.interpreter === session.name);
  const week = summarize(mine.filter((call) => call.startedAt > DATA_ANCHOR - WEEK));
  const rated = mine.filter((call) => call.rating !== null).slice(0, 50);
  const rating = rated.reduce((sum, call) => sum + (call.rating ?? 0), 0) / Math.max(rated.length, 1);

  return (
    <>
      <PageHeader title={`Hello, ${session.name.split(' ')[0]}`} lede={`${PERSONAS.interpreter.detail}. Calls reach you only while you are online.`} />
      <CallBar />
      <dl className={styles.tiles}>
        <StatTile label="Calls, last 7 days" value={formatCount(week.calls)} />
        <StatTile label="Talk time, last 7 days" value={formatDuration(week.talkSeconds)} />
        <StatTile label="Call quality" value={`${rating.toFixed(1)} / 5`} hint={`Last ${rated.length} rated calls`} />
      </dl>
      <section className={styles.recent} aria-labelledby="recent-title">
        <div className={styles.recentHead}>
          <h2 id="recent-title">Recent calls</h2>
          <ButtonLink href="/interpreter/logs" size="small">
            All calls
          </ButtonLink>
        </div>
        <DataTable caption="Recent calls" columns={recentColumns} rows={mine.slice(0, 5)} rowKey={(call) => call.id} />
      </section>
    </>
  );
}
