'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { chargeFor, LANGUAGES, MODALITIES } from '@/data/calls';
import { saveRecordedCall } from '@/data/recorded-calls';
import { requireRole } from '@/lib/session';

const finishedCallSchema = z.object({
  id: z.string().regex(/^R-\d{1,9}$/),
  account: z.string().min(1).max(60),
  caller: z.string().min(1).max(60),
  language: z.enum(LANGUAGES),
  modality: z.enum(MODALITIES),
  startedAt: z.number().int().positive(),
  durationSec: z.number().int().min(0).max(86_400),
  waitSec: z.number().int().min(0).max(3_600),
  rating: z.number().int().min(1).max(5).nullable(),
});

export type FinishedCall = z.infer<typeof finishedCallSchema>;

/**
 * Stores a finished call. The client reports what happened; who took the
 * call and what it costs are decided here, from the session and the rates.
 */
export async function recordCall(input: FinishedCall): Promise<{ ok: boolean }> {
  const session = await requireRole('interpreter');
  const parsed = finishedCallSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  const call = parsed.data;
  const saved = await saveRecordedCall({
    ...call,
    // A client clock cannot put a call in the future.
    startedAt: Math.min(call.startedAt, Date.now()),
    interpreter: session.name,
    status: 'completed',
    chargeCents: chargeFor(call.modality, call.durationSec),
  });
  if (!saved) return { ok: false };
  revalidatePath('/interpreter', 'layout');
  return { ok: true };
}
