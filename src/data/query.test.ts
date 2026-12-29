import { describe, expect, it } from 'vitest';

import { parseLogsParams } from '@/lib/logs-params.parse';

import { allCalls, CALL_COUNT } from './calls';
import { filterCalls, inScope, PAGE_SIZE, queryCalls, summarize } from './query';

const calls = allCalls();

describe('mock call data', () => {
  it('is deterministic and newest first', () => {
    expect(calls).toHaveLength(CALL_COUNT);
    // A known record: a different seed or generator would not produce it.
    expect(calls[0]).toMatchObject({ id: 'C-481904', account: 'Riverbend Urgent Care', interpreter: 'Idris Sato', language: 'Portuguese', waitSec: 5, durationSec: 3401, chargeCents: 11115 });
    expect(calls.every((call, i) => i === 0 || calls[i - 1]!.startedAt >= call.startedAt)).toBe(true);
  });

  it('has unique ids', () => {
    expect(new Set(calls.map((call) => call.id)).size).toBe(CALL_COUNT);
  });
});

describe('scope and summary', () => {
  it('keeps an interpreter to their own calls', () => {
    const theirs = calls.find((call) => call.interpreter === 'Inés Morel')!;
    const someoneElses = calls.find((call) => call.interpreter !== 'Inés Morel')!;
    expect(inScope(theirs, { interpreter: 'Inés Morel' })).toBe(true);
    expect(inScope(someoneElses, { interpreter: 'Inés Morel' })).toBe(false);
    expect(inScope(someoneElses, {})).toBe(true);
  });

  it('takes the mean of the two middle waits when the count is even', () => {
    const base = calls.find((call) => call.status === 'completed')!;
    const waits = (...seconds: number[]) => summarize(seconds.map((waitSec) => ({ ...base, waitSec }))).medianWaitSec;
    expect(waits(4, 20)).toBe(12);
    expect(waits(4, 9, 20)).toBe(9);
    expect(waits()).toBe(0);
  });
});

describe('queryCalls', () => {
  it('returns one page and the total', () => {
    const page = queryCalls(calls, parseLogsParams({}));
    expect(page.rows).toHaveLength(PAGE_SIZE);
    expect(page.total).toBe(CALL_COUNT);
    expect(page.pageCount).toBe(CALL_COUNT / PAGE_SIZE);
  });

  it('combines filters', () => {
    const params = parseLogsParams({ status: 'completed', modality: 'video', language: 'Korean', from: '2026-12-01', to: '2026-12-07' });
    const rows = filterCalls(calls, params);
    expect(rows.length).toBeGreaterThan(0);
    for (const call of rows) {
      expect(call).toMatchObject({ status: 'completed', modality: 'video', language: 'Korean' });
      expect(new Date(call.startedAt).toISOString().slice(0, 10) >= '2026-12-01').toBe(true);
      expect(new Date(call.startedAt).toISOString().slice(0, 10) <= '2026-12-07').toBe(true);
    }
  });

  it('searches id, account and people without regard to case', () => {
    const target = calls[1234]!;
    expect(filterCalls(calls, parseLogsParams({ q: target.id.toLowerCase() })).map((call) => call.id)).toContain(target.id);
    expect(filterCalls(calls, parseLogsParams({ q: 'CEDAR valley' })).every((call) => call.account === 'Cedar Valley Hospital')).toBe(true);
  });

  it('sorts both ways', () => {
    const longest = filterCalls(calls, parseLogsParams({ sort: 'duration' }));
    expect(longest[0]!.durationSec).toBeGreaterThanOrEqual(longest[1]!.durationSec);
    const shortest = filterCalls(calls, parseLogsParams({ sort: 'duration', dir: 'asc' }));
    expect(shortest[0]!.durationSec).toBeLessThanOrEqual(shortest.at(-1)!.durationSec);
  });

  it('clamps a page past the end to the last page', () => {
    const page = queryCalls(calls, parseLogsParams({ language: 'Polish', page: '9999' }));
    expect(page.page).toBe(page.pageCount);
    expect(page.rows.length).toBeGreaterThan(0);
  });

  it('counts statuses with every other filter applied, ignoring the status filter itself', () => {
    const page = queryCalls(calls, parseLogsParams({ language: 'Somali', status: 'missed' }));
    const somali = calls.filter((call) => call.language === 'Somali');
    expect(page.statusCounts.completed + page.statusCounts.missed + page.statusCounts.abandoned).toBe(somali.length);
    expect(page.total).toBe(page.statusCounts.missed);
  });

  it('scopes to one interpreter', () => {
    const rows = filterCalls(calls, parseLogsParams({}), { interpreter: 'Inés Morel' });
    expect(rows.length).toBeGreaterThan(50);
    expect(rows.every((call) => call.interpreter === 'Inés Morel')).toBe(true);
  });

  it('summarises', () => {
    const summary = summarize(calls);
    expect(summary.calls).toBe(CALL_COUNT);
    expect(summary.missed).toBe(calls.filter((call) => call.status === 'missed').length);
    expect(summary.chargeCents).toBe(calls.reduce((sum, call) => sum + call.chargeCents, 0));
    expect(summarize([])).toMatchObject({ calls: 0, medianWaitSec: 0 });
  });
});
