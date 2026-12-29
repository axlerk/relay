import 'server-only';

import { cookies } from 'next/headers';

import { dropUntilFits } from '@/lib/cookie-budget';
import { savedRatesSchema } from '@/lib/rates';
import type { SavedRates } from '@/lib/rates';

const COOKIE = 'relay_rates';
/** A cookie is the demo's database: a few scopes at most, and fewer if they are large. */
const MAX_SCOPES = 3;

export async function readSavedRates(): Promise<SavedRates> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return {};
  try {
    return savedRatesSchema.parse(JSON.parse(raw));
  } catch {
    return {};
  }
}

/**
 * Saves one scope and returns everything now stored, or null when the scope
 * does not fit. Scopes saved longest ago make room first.
 */
export async function writeSavedRates(key: string, values: SavedRates[string]): Promise<SavedRates | null> {
  const others = Object.entries(await readSavedRates()).filter(([scope]) => scope !== key);
  const newestFirst = [[key, values] as const, ...others.reverse()].slice(0, MAX_SCOPES);
  const kept = dropUntilFits(COOKIE, newestFirst, (entries) => JSON.stringify(Object.fromEntries(entries)));
  if (!kept) return null;
  const saved: SavedRates = Object.fromEntries(kept.reverse());
  (await cookies()).set(COOKIE, JSON.stringify(saved), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return saved;
}
