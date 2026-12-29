import { describe, expect, it } from 'vitest';

import { dropUntilFits, fitsCookie } from './cookie-budget';

describe('cookie budget', () => {
  it('counts the percent-encoded size, not the characters', () => {
    expect(fitsCookie('c', 'a'.repeat(3990))).toBe(true);
    // 500 characters, nine encoded bytes each.
    expect(fitsCookie('c', '界'.repeat(500))).toBe(false);
  });

  it('drops from the end until the list fits and keeps the first item', () => {
    const items = ['first', ...Array.from({ length: 5 }, () => '界'.repeat(100))];
    const kept = dropUntilFits('c', items, JSON.stringify);
    expect(kept?.[0]).toBe('first');
    expect(kept!.length).toBeLessThan(items.length);
    expect(fitsCookie('c', JSON.stringify(kept))).toBe(true);
  });

  it('reports when even the first item is too big', () => {
    expect(dropUntilFits('c', ['界'.repeat(500)], JSON.stringify)).toBeNull();
  });
});
