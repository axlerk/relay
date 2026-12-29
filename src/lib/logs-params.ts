import type { CallStatus, Language, Modality } from '@/data/calls';

export const SORT_KEYS = ['started', 'duration', 'wait', 'charge'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

/**
 * The whole state of the call-logs screen, as it lives in the URL. This file
 * has no dependencies, so the filter bar can import it without pulling the
 * validation library into the browser; parsing lives in `logs-params.parse.ts`.
 */
export type LogsParams = {
  q: string;
  status: CallStatus[];
  modality?: Modality;
  language?: Language;
  /** ISO dates, `YYYY-MM-DD`. */
  from?: string;
  to?: string;
  sort: SortKey;
  dir: 'asc' | 'desc';
  page: number;
  /** The call shown in the drawer. */
  call?: string;
};

/** Writes only what differs from the defaults, so URLs stay short and canonical. */
export function logsQuery(params: LogsParams): string {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  for (const status of params.status) query.append('status', status);
  if (params.modality) query.set('modality', params.modality);
  if (params.language) query.set('language', params.language);
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  if (params.sort !== 'started') query.set('sort', params.sort);
  if (params.dir !== 'desc') query.set('dir', params.dir);
  if (params.page > 1) query.set('page', String(params.page));
  if (params.call) query.set('call', params.call);
  const text = query.toString();
  return text ? `?${text}` : '';
}

/** Changing a filter or the sort order goes back to page 1 in the same URL write. */
export function withParams(params: LogsParams, patch: Partial<LogsParams>): LogsParams {
  const resetsPage = Object.keys(patch).some((key) => key !== 'page' && key !== 'call');
  return { ...params, ...(resetsPage ? { page: 1 } : null), ...patch };
}

export function hasFilters(params: LogsParams): boolean {
  return Boolean(
    params.q || params.status.length || params.modality || params.language || params.from || params.to,
  );
}
