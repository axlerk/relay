/*
 * A browser drops a cookie whose name and value together pass 4,096 bytes,
 * and it does so silently. Next.js percent-encodes the value, so JSON costs
 * about three bytes for every quote, brace and comma.
 */
const COOKIE_BYTES = 4000;

export const fitsCookie = (name: string, value: string) => name.length + encodeURIComponent(value).length <= COOKIE_BYTES;

/**
 * Drops items from the end until the serialised list fits in a cookie.
 * Put the item that must survive first; null means even that one is too big.
 */
export function dropUntilFits<T>(name: string, items: readonly T[], serialize: (items: readonly T[]) => string): T[] | null {
  for (let count = items.length; count > 0; count--) {
    const kept = items.slice(0, count);
    if (fitsCookie(name, serialize(kept))) return kept;
  }
  return null;
}
