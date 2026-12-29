'use server';

import { scopeKey, validateRates } from '@/lib/rates';
import type { RatesErrors, RatesFormValues, SavedRates } from '@/lib/rates';
import { requireRole } from '@/lib/session';

import { writeSavedRates } from './store';

export type SaveResult =
  | { ok: true; saved: SavedRates }
  | { ok: false; errors: RatesErrors | null; message: string };

/**
 * Validates with the same schema the form used, then stores the values.
 * `simulateFailure` is the demo's switch for showing the optimistic rollback.
 */
export async function saveRates(values: RatesFormValues, simulateFailure: boolean): Promise<SaveResult> {
  await requireRole('admin');
  // Stands in for a database write.
  await new Promise((resolve) => setTimeout(resolve, 700));

  const result = validateRates(values);
  if (result.errors) return { ok: false, errors: result.errors, message: 'Some fields need attention.' };
  if (simulateFailure) {
    return { ok: false, errors: null, message: 'The server could not save these rates. Nothing was changed.' };
  }
  const saved = await writeSavedRates(scopeKey(values), values);
  if (!saved) return { ok: false, errors: null, message: 'These rates are too large to store. Nothing was changed.' };
  return { ok: true, saved };
}
