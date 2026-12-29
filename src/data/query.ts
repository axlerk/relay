import type { LogsParams } from '@/lib/logs-params';

import { searchText, STATUSES } from './calls';
import type { CallRecord, CallStatus } from './calls';

export const PAGE_SIZE = 25;
/** A CSV export stops here, so one request stays within a small CPU budget. */
export const EXPORT_LIMIT = 2000;

export type Scope = { interpreter?: string };

/** An interpreter sees their own calls only; an empty scope sees every call. */
export const inScope = (call: CallRecord, scope: Scope) => !scope.interpreter || call.interpreter === scope.interpreter;

const sorters = {
  started: (call: CallRecord) => call.startedAt,
  duration: (call: CallRecord) => call.durationSec,
  wait: (call: CallRecord) => call.waitSec,
  charge: (call: CallRecord) => call.chargeCents,
} satisfies Record<LogsParams['sort'], (call: CallRecord) => number>;

const dayStart = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

function matcher(params: LogsParams, scope: Scope, ignoreStatus = false) {
  const needle = params.q.toLowerCase();
  const from = params.from ? dayStart(params.from) : -Infinity;
  const to = params.to ? dayStart(params.to) + 86_400_000 : Infinity;
  const statuses = ignoreStatus || params.status.length === 0 ? null : new Set<CallStatus>(params.status);

  return (call: CallRecord) =>
    inScope(call, scope) &&
    (!statuses || statuses.has(call.status)) &&
    (!params.modality || call.modality === params.modality) &&
    (!params.language || call.language === params.language) &&
    call.startedAt >= from &&
    call.startedAt < to &&
    (!needle || searchText(call).includes(needle));
}

export function filterCalls(calls: readonly CallRecord[], params: LogsParams, scope: Scope = {}): CallRecord[] {
  const rows = calls.filter(matcher(params, scope));
  const value = sorters[params.sort];
  const sign = params.dir === 'asc' ? 1 : -1;
  // Ties fall back to newest first, so paging is stable.
  return rows.sort((a, b) => sign * (value(a) - value(b)) || b.startedAt - a.startedAt);
}

export type LogsPage = {
  rows: CallRecord[];
  total: number;
  page: number;
  pageCount: number;
  statusCounts: Record<CallStatus, number>;
};

export function queryCalls(calls: readonly CallRecord[], params: LogsParams, scope: Scope = {}): LogsPage {
  const filtered = filterCalls(calls, params, scope);
  const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
  const page = Math.min(params.page, Math.max(pageCount, 1));

  // Chip counts answer "how many would I get": every filter except status itself.
  const statusCounts = Object.fromEntries(STATUSES.map((status) => [status, 0])) as Record<CallStatus, number>;
  const matchesOtherFilters = matcher(params, scope, true);
  for (const call of calls) if (matchesOtherFilters(call)) statusCounts[call.status]++;

  return {
    rows: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: filtered.length,
    page,
    pageCount,
    statusCounts,
  };
}

export type LogsSummary = {
  calls: number;
  talkSeconds: number;
  missed: number;
  medianWaitSec: number;
  chargeCents: number;
};

export function summarize(calls: readonly CallRecord[]): LogsSummary {
  let talkSeconds = 0;
  let missed = 0;
  let chargeCents = 0;
  const waits: number[] = [];
  for (const call of calls) {
    talkSeconds += call.durationSec;
    chargeCents += call.chargeCents;
    if (call.status === 'missed') missed++;
    else waits.push(call.waitSec);
  }
  waits.sort((a, b) => a - b);
  const middle = waits.length >> 1;
  // An even count has two middle values; the median is their mean.
  const medianWaitSec = waits.length % 2 ? waits[middle]! : Math.round(((waits[middle - 1] ?? 0) + (waits[middle] ?? 0)) / 2);
  return { calls: calls.length, talkSeconds, missed, chargeCents, medianWaitSec };
}
