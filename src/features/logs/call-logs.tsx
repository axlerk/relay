import Link from 'next/link';
import { Suspense } from 'react';

import { PER_MINUTE_CENTS, STATUS_LABEL } from '@/data/calls';
import type { CallRecord, CallStatus } from '@/data/calls';
import { EXPORT_LIMIT, filterCalls, inScope, PAGE_SIZE, queryCalls, summarize } from '@/data/query';
import { callsWithRecorded } from '@/data/recorded-calls';
import { formatCount, formatDateTime, formatDuration, formatLongDateTime, formatMoney } from '@/lib/format';
import { hasFilters, logsQuery, withParams } from '@/lib/logs-params';
import { parseLogsParams } from '@/lib/logs-params.parse';
import type { LogsParams, SortKey } from '@/lib/logs-params';
import type { RawSearchParams } from '@/lib/logs-params.parse';
import { Badge, EmptyState, Skeleton, StatTile } from '@/ui/bits';
import { ButtonLink } from '@/ui/button';
import { DataTable, Pagination, rowLinkClass } from '@/ui/data-table';
import type { Column } from '@/ui/data-table';
import { Icon } from '@/ui/icon';
import { PageHeader } from '@/ui/shell/app-shell';

import { CallDrawer } from './call-drawer';
import { FilterBar } from './filter-bar';
import styles from './logs.module.css';

const STATUS_TONE: Record<CallStatus, 'good' | 'bad' | 'warn'> = {
  completed: 'good',
  missed: 'bad',
  abandoned: 'warn',
};

type Scope = { kind: 'admin' } | { kind: 'interpreter'; name: string };

type CallLogsProps = {
  scope: Scope;
  basePath: string;
  searchParams: RawSearchParams;
};

const rowId = (id: string) => `call-${id}`;

/*
 * Columns leave as the table narrows, least needed first; everything hidden
 * is still in the row's drawer. The admin table has two more columns than
 * the interpreter's, so its Type and Wait go one step earlier.
 */
function columns(scope: Scope, href: (patch: Partial<LogsParams>) => string): Column<CallRecord, SortKey>[] {
  const admin = scope.kind === 'admin';
  const extras = admin ? 70 : 60;
  const list: Array<Column<CallRecord, SortKey> | false> = [
    {
      id: 'id',
      header: 'Call',
      cell: (call) => (
        <>
          <Link id={rowId(call.id)} className={rowLinkClass} href={href({ call: call.id })} scroll={false} prefetch={false}>
            {call.id}
          </Link>
          <span className={`${styles.sub} ${styles.when}`}>{formatDateTime(call.startedAt)}</span>
        </>
      ),
    },
    { id: 'started', header: 'Started (UTC)', sortKey: 'started', hideBelow: 40, cell: (call) => formatDateTime(call.startedAt) },
    {
      id: 'account',
      header: 'Account',
      hideBelow: 40,
      wrap: true,
      cell: (call) => (
        <>
          {call.account}
          <span className={styles.sub}>{call.caller}</span>
        </>
      ),
    },
    { id: 'language', header: 'Language', hideBelow: 52, cell: (call) => call.language },
    admin && { id: 'interpreter', header: 'Interpreter', hideBelow: 60, cell: (call) => call.interpreter },
    {
      id: 'type',
      header: 'Type',
      hideBelow: extras,
      cell: (call) => (
        <span className={styles.type}>
          <Icon name={call.modality === 'video' ? 'video' : 'phone'} size={16} />
          {call.modality === 'video' ? 'Video' : 'Audio'}
        </span>
      ),
    },
    { id: 'wait', header: 'Wait', sortKey: 'wait', align: 'end', hideBelow: extras, cell: (call) => formatDuration(call.waitSec) },
    {
      id: 'duration',
      header: 'Length',
      sortKey: 'duration',
      align: 'end',
      cell: (call) => (call.durationSec ? formatDuration(call.durationSec) : '—'),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (call) => <Badge tone={STATUS_TONE[call.status]}>{STATUS_LABEL[call.status]}</Badge>,
    },
    admin && {
      id: 'charge',
      header: 'Charge',
      sortKey: 'charge',
      align: 'end',
      hideBelow: 52,
      cell: (call) => (call.chargeCents ? formatMoney(call.chargeCents) : '—'),
    },
  ];
  return list.filter((column) => column !== false);
}

/**
 * The call-logs screen for both roles: one component with a scope, which
 * narrows the rows and picks the columns.
 */
export async function CallLogs({ scope, basePath, searchParams }: CallLogsProps) {
  const params = parseLogsParams(searchParams);
  const dataScope = scope.kind === 'interpreter' ? { interpreter: scope.name } : {};
  const calls = await callsWithRecorded();
  const result = queryCalls(calls, params, dataScope);

  const href = (patch: Partial<LogsParams>) => basePath + logsQuery(withParams(params, patch));
  // The drawer is another way to read a call, so it gets the same scope as the rows.
  const open = params.call ? calls.find((call) => call.id === params.call && inScope(call, dataScope)) : undefined;
  // Tiles depend on the filters only; paging or sorting must not blank them.
  const filterKey = logsQuery({ ...params, page: 1, sort: 'started', dir: 'desc', call: undefined });

  return (
    <>
      <PageHeader
        title="Call logs"
        lede={
          scope.kind === 'admin'
            ? 'Every call across your accounts. Filters live in the URL, so a view can be shared or bookmarked.'
            : 'Your calls. Finish one from Home and it shows up here.'
        }
        actions={
          scope.kind === 'admin' && (
            <ButtonLink href={`${basePath}/export${logsQuery({ ...params, page: 1, call: undefined })}`} prefetch={false} download>
              <Icon name="download" size={18} />
              {result.total > EXPORT_LIMIT ? `Export first ${formatCount(EXPORT_LIMIT)} as CSV` : 'Export CSV'}
            </ButtonLink>
          )
        }
      />

      <Suspense key={filterKey} fallback={<TilesSkeleton admin={scope.kind === 'admin'} />}>
        <Tiles calls={calls} params={params} scope={scope} />
      </Suspense>

      <div className={styles.workbench}>
        <FilterBar basePath={basePath} params={params} statusCounts={result.statusCounts} total={result.total} />
        <div className={styles.results}>
          <DataTable
            caption="Calls"
            columns={columns(scope, href)}
            rows={result.rows}
            rowKey={(call) => call.id}
            sort={{ key: params.sort, direction: params.dir }}
            sortHref={(sort, dir) => href({ sort, dir })}
            currentRow={open?.id}
            empty={
              <EmptyState title="No calls match these filters">
                {hasFilters(params) && <Link href={basePath}>Clear filters</Link>}
              </EmptyState>
            }
            footer={
              <Pagination
                page={result.page}
                pageCount={result.pageCount}
                total={result.total}
                pageSize={PAGE_SIZE}
                href={(page) => href({ page })}
              />
            }
          />
        </div>
      </div>

      {open && (
        <CallDrawer title={`Call ${open.id}`} closeHref={href({ call: undefined })} returnFocusTo={rowId(open.id)}>
          <CallDetail call={open} admin={scope.kind === 'admin'} />
        </CallDrawer>
      )}
    </>
  );
}

const TILE_LABELS = { admin: ['Calls', 'Talk time', 'Missed', 'Median wait', 'Charges'], interpreter: ['Calls', 'Talk time', 'Median wait'] };

/** Same grid, same tile sizes as the real thing, so nothing moves when it lands. */
function TilesSkeleton({ admin }: { admin: boolean }) {
  return (
    <dl className={styles.tiles} aria-busy="true">
      {TILE_LABELS[admin ? 'admin' : 'interpreter'].map((label) => (
        <StatTile key={label} label={label} value={<Skeleton width="5ch" height="1.2em" />} hint={<Skeleton width="9ch" />} />
      ))}
    </dl>
  );
}

async function Tiles({ calls, params, scope }: { calls: readonly CallRecord[]; params: LogsParams; scope: Scope }) {
  // Stands in for a slow aggregate query. The table above does not wait for it.
  await new Promise((resolve) => setTimeout(resolve, 600));
  const summary = summarize(filterCalls(calls, params, scope.kind === 'interpreter' ? { interpreter: scope.name } : {}));
  const answered = summary.calls - summary.missed;
  const admin = scope.kind === 'admin';

  return (
    <dl className={styles.tiles}>
      <StatTile label="Calls" value={formatCount(summary.calls)} hint={`${formatCount(answered)} answered`} />
      <StatTile
        label="Talk time"
        value={`${formatCount(Math.round(summary.talkSeconds / 3600))} h`}
        hint={answered ? `${formatDuration(summary.talkSeconds / answered)} per call` : 'No answered calls'}
      />
      {admin && (
        <StatTile
          label="Missed"
          value={formatCount(summary.missed)}
          hint={summary.calls ? `${((summary.missed / summary.calls) * 100).toFixed(1)}% of calls` : '—'}
        />
      )}
      <StatTile label="Median wait" value={formatDuration(summary.medianWaitSec)} hint="Answered calls" />
      {admin && (
        <StatTile label="Charges" value={formatMoney(summary.chargeCents)} hint="Before cancellation fees" />
      )}
    </dl>
  );
}

function CallDetail({ call, admin }: { call: CallRecord; admin: boolean }) {
  const answeredAt = call.startedAt + call.waitSec * 1000;
  const minutes = Math.ceil(call.durationSec / 60);
  return (
    <div className={styles.detail}>
      <div className={styles.detailHead}>
        <Badge tone={STATUS_TONE[call.status]}>{STATUS_LABEL[call.status]}</Badge>
        <span>{call.language} ↔ English</span>
      </div>
      <dl className={styles.detailList}>
        <dt>Account</dt>
        <dd>{call.account}</dd>
        <dt>Caller</dt>
        <dd>{call.caller}</dd>
        <dt>Interpreter</dt>
        <dd>{call.interpreter}</dd>
        <dt>Type</dt>
        <dd>{call.modality === 'video' ? 'Video' : 'Audio'}</dd>
        <dt>Call quality</dt>
        <dd>{call.rating ? `${call.rating} of 5` : 'Not rated'}</dd>
        {admin && (
          <>
            <dt>Charge</dt>
            <dd>
              {call.chargeCents
                ? `${formatMoney(call.chargeCents)} (${minutes} min × ${formatMoney(PER_MINUTE_CENTS[call.modality])})`
                : 'No charge'}
            </dd>
          </>
        )}
      </dl>
      <section>
        <h3 className={styles.sectionTitle}>Timeline</h3>
        <ol role="list" className={styles.timeline}>
          <li>
            Call placed
            <time>{formatLongDateTime(call.startedAt)}</time>
          </li>
          {call.status === 'missed' ? (
            <li>
              No interpreter answered
              <time>after {formatDuration(call.waitSec)}</time>
            </li>
          ) : (
            <li>
              Answered by {call.interpreter}
              <time>after {formatDuration(call.waitSec)}</time>
            </li>
          )}
          {call.status === 'completed' && (
            <li>
              Ended
              <time>
                {formatLongDateTime(answeredAt + call.durationSec * 1000)} · {formatDuration(call.durationSec)}
              </time>
            </li>
          )}
          {call.status === 'abandoned' && (
            <li>
              Caller left before the call started
              <time>{formatLongDateTime(answeredAt)}</time>
            </li>
          )}
        </ol>
      </section>
    </div>
  );
}
