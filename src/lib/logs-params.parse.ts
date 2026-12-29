import { z } from 'zod';

import { LANGUAGES, MODALITIES, STATUSES } from '@/data/calls';

import { SORT_KEYS } from './logs-params';
import type { LogsParams } from './logs-params';

/** A real calendar day: 2026-02-30 has the right shape and is not one. */
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`);
    return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
  });

/**
 * Every field has its own fallback, so one bad value in a pasted URL resets
 * that field and nothing else.
 */
const schema = z.object({
  q: z.string().trim().max(60).catch(''),
  status: z.array(z.enum(STATUSES)).catch([]),
  modality: z.enum(MODALITIES).optional().catch(undefined),
  language: z.enum(LANGUAGES).optional().catch(undefined),
  from: isoDate.optional().catch(undefined),
  to: isoDate.optional().catch(undefined),
  sort: z.enum(SORT_KEYS).catch('started'),
  dir: z.enum(['asc', 'desc']).catch('desc'),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  call: z
    .string()
    .regex(/^[A-Z]-\d{1,9}$/)
    .optional()
    .catch(undefined),
});

export type RawSearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || undefined;
const all = (value: string | string[] | undefined) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

export function parseLogsParams(raw: RawSearchParams): LogsParams {
  return schema.parse({
    q: first(raw.q) ?? '',
    status: [...new Set(all(raw.status))],
    modality: first(raw.modality),
    language: first(raw.language),
    from: first(raw.from),
    to: first(raw.to),
    sort: first(raw.sort),
    dir: first(raw.dir),
    page: first(raw.page),
    call: first(raw.call),
  });
}
