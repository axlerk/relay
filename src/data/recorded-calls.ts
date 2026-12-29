import 'server-only';

import { cookies } from 'next/headers';
import { z } from 'zod';

import { dropUntilFits } from '@/lib/cookie-budget';

import { allCalls, LANGUAGES, MODALITIES, STATUSES } from './calls';
import type { CallRecord } from './calls';

/*
 * Relay has no database. Calls taken in the demo are kept in an http-only
 * cookie, which the server reads like a table: small, per-browser, and enough
 * for a finished call to show up in the logs of both roles.
 */
const COOKIE = 'relay_calls';
const LIMIT = 6;

const recordSchema = z.object({
  id: z.string().regex(/^R-\d{1,9}$/),
  // Within what a Date can hold, so formatting a tampered cookie cannot throw.
  startedAt: z.number().int().positive().max(8.64e15),
  account: z.string().max(60),
  caller: z.string().max(60),
  interpreter: z.string().max(60),
  language: z.enum(LANGUAGES),
  modality: z.enum(MODALITIES),
  status: z.enum(STATUSES),
  durationSec: z.number().int().min(0).max(86_400),
  waitSec: z.number().int().min(0).max(3_600),
  rating: z.number().int().min(1).max(5).nullable(),
  chargeCents: z.number().int().min(0),
});

export async function recordedCalls(): Promise<CallRecord[]> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return [];
  try {
    return z.array(recordSchema).max(LIMIT).parse(JSON.parse(raw));
  } catch {
    return [];
  }
}

/** False when the call cannot be kept. */
export async function saveRecordedCall(call: CallRecord): Promise<boolean> {
  // Newest first, so the oldest calls are the ones that go when space runs out.
  const calls = dropUntilFits(COOKIE, [recordSchema.parse(call), ...(await recordedCalls())].slice(0, LIMIT), JSON.stringify);
  if (!calls) return false;
  (await cookies()).set(COOKIE, JSON.stringify(calls), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return true;
}

/** Demo calls first, then the generated history. */
export async function callsWithRecorded(): Promise<CallRecord[]> {
  const recorded = await recordedCalls();
  return recorded.length ? [...recorded, ...allCalls()] : allCalls();
}
