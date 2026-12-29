import { describe, expect, it } from 'vitest';

import { hasFilters, logsQuery, withParams } from './logs-params';
import { parseLogsParams } from './logs-params.parse';

describe('call-log URL parameters', () => {
  it('fills defaults for an empty URL and writes them back as an empty query', () => {
    const params = parseLogsParams({});
    expect(params).toMatchObject({ q: '', status: [], sort: 'started', dir: 'desc', page: 1 });
    expect(logsQuery(params)).toBe('');
    expect(hasFilters(params)).toBe(false);
  });

  it('round-trips a full state', () => {
    const query = '?q=cedar&status=completed&status=missed&modality=video&language=Spanish&from=2026-12-01&to=2026-12-24&sort=duration&dir=asc&page=3&call=C-481204';
    const raw: Record<string, string[]> = {};
    for (const [key, value] of new URLSearchParams(query)) (raw[key] ??= []).push(value);
    expect(logsQuery(parseLogsParams(raw))).toBe(query);
  });

  it('drops a date that has the right shape and is not a calendar day', () => {
    expect(parseLogsParams({ from: '2026-13-01', to: '2026-02-30' })).toMatchObject({ from: undefined, to: undefined });
    expect(parseLogsParams({ from: '2026-02-28', to: '2028-02-29' })).toMatchObject({ from: '2026-02-28', to: '2028-02-29' });
  });

  it('resets only the bad field of a tampered URL', () => {
    const params = parseLogsParams({
      status: ['completed', 'exploded'],
      modality: 'hologram',
      language: 'Spanish',
      from: '12/01/2026',
      sort: 'price',
      page: '-4',
      call: '<script>',
    });
    expect(params).toMatchObject({ status: [], modality: undefined, language: 'Spanish', from: undefined, sort: 'started', page: 1, call: undefined });
  });

  it('accepts a repeated or a single value and drops duplicates', () => {
    expect(parseLogsParams({ status: 'missed' }).status).toEqual(['missed']);
    expect(parseLogsParams({ status: ['missed', 'missed'] }).status).toEqual(['missed']);
    expect(parseLogsParams({ q: ['a', 'b'] }).q).toBe('a');
  });

  it('goes back to page 1 when a filter or the sort changes, but not when the page or drawer does', () => {
    const page4 = parseLogsParams({ page: '4' });
    expect(withParams(page4, { language: 'Korean' }).page).toBe(1);
    expect(withParams(page4, { sort: 'charge' }).page).toBe(1);
    expect(withParams(page4, { call: 'C-1' }).page).toBe(4);
    expect(withParams(page4, { page: 5 }).page).toBe(5);
  });
});
