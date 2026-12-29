import { describe, expect, it } from 'vitest';

import { cardToTier, DEFAULT_VALUES, describeTier, parseMoney, REASONS, tierToCard, validateRates, valuesForScope } from './rates';
import type { CardValues, RatesFormValues } from './rates';

const card = (patch: Partial<CardValues> = {}): CardValues => ({ key: 'k', reasons: ['no-show'], withinHours: '24', feeType: 'percent', amount: '50', ...patch });
const values = (patch: Partial<RatesFormValues> = {}): RatesFormValues => ({ ...DEFAULT_VALUES, ...patch });

describe('money', () => {
  it.each([
    ['1.45', 145],
    ['$40', 4000],
    [' 0.5 ', 50],
    ['68.00', 6800],
  ])('parses %s', (text, cents) => expect(parseMoney(text)).toBe(cents));
  it.each(['', 'abc', '1.234', '-5', '1,50'])('rejects %j', (text) => expect(parseMoney(text)).toBeNull());
});

describe('card ↔ tier mapping', () => {
  it('stores every reason as "any" and expands it back', () => {
    const tier = cardToTier(card({ reasons: [...REASONS].reverse() }));
    expect(tier).toEqual({ reasons: 'any', withinHours: 24, fee: { kind: 'percent', value: 50 } });
    expect(tierToCard(tier!, 'k').reasons).toEqual([...REASONS]);
  });

  it('keeps a subset of reasons in canonical order', () => {
    expect(cardToTier(card({ reasons: ['rescheduled', 'client-cancelled'] }))?.reasons).toEqual(['client-cancelled', 'rescheduled']);
  });

  it('maps a fixed fee to cents and back', () => {
    const tier = cardToTier(card({ feeType: 'fixed', amount: '40' }));
    expect(tier?.fee).toEqual({ kind: 'fixed', cents: 4000 });
    expect(tierToCard(tier!, 'k')).toMatchObject({ feeType: 'fixed', amount: '40.00' });
  });

  it('round-trips a card', () => {
    const original = card({ reasons: ['client-cancelled', 'no-show'], withinHours: '2', amount: '100' });
    expect(tierToCard(cardToTier(original)!, 'k')).toEqual(original);
  });

  it('gives no tier for an unfinished card', () => {
    expect(cardToTier(card({ amount: '' }))).toBeNull();
    expect(cardToTier(card({ withinHours: 'soon' }))).toBeNull();
  });
});

describe('validateRates', () => {
  it('accepts the starting values and sorts tiers by hours', () => {
    const result = validateRates(DEFAULT_VALUES);
    expect(result.errors).toBeNull();
    expect(result.policy?.scope).toEqual({ kind: 'default' });
    expect(result.policy?.cancellation?.map((tier) => tier.withinHours)).toEqual([2, 24]);
    expect(result.policy?.rates.audio).toEqual({ cents: 145, unit: 'minute', minimumMinutes: 1 });
  });

  it('needs a language only in language mode', () => {
    expect(validateRates(values({ mode: 'language', language: '' })).errors).toEqual({ language: expect.any(String) });
    expect(validateRates(values({ mode: 'language', language: 'Korean' })).policy?.scope).toEqual({ kind: 'language', language: 'Korean' });
  });

  it('skips the cards when a language inherits the default rules', () => {
    const broken = [card({ amount: '', withinHours: '' })];
    const inherited = validateRates(values({ mode: 'language', language: 'Korean', inheritCancellation: true, cards: broken }));
    expect(inherited.errors).toBeNull();
    expect(inherited.policy?.cancellation).toBeNull();
    const own = validateRates(values({ mode: 'language', language: 'Korean', inheritCancellation: false, cards: broken }));
    expect(Object.keys(own.errors ?? {})).toEqual(['cards.0.withinHours', 'cards.0.amount']);
  });

  it('ignores the inherit switch for the account default', () => {
    expect(validateRates(values({ mode: 'default', inheritCancellation: true })).policy?.cancellation).toHaveLength(2);
  });

  it('reports each problem at the path of its field', () => {
    const result = validateRates(
      values({
        rates: { ...DEFAULT_VALUES.rates, video: { amount: '0', unit: 'minute', minimum: '500' } },
        cards: [card({ reasons: [] }), card({ key: 'b', amount: '150' }), card({ key: 'c', feeType: 'fixed', amount: 'free', withinHours: '24' })],
      }),
    );
    expect(Object.keys(result.errors ?? {}).sort()).toEqual(
      ['rates.video.amount', 'rates.video.minimum', 'cards.0.reasons', 'cards.1.withinHours', 'cards.1.amount', 'cards.2.withinHours', 'cards.2.amount'].sort(),
    );
    expect(result.errors?.['cards.1.withinHours']).toBe('Rule 1 already covers 24 hours.');
  });

  it('allows a policy with no cancellation rules', () => {
    expect(validateRates(values({ cards: [] })).policy?.cancellation).toEqual([]);
  });
});

describe('scopes and wording', () => {
  it('starts a new language from the saved default', () => {
    const saved = { default: values({ rates: { ...DEFAULT_VALUES.rates, audio: { amount: '2.00', unit: 'minute', minimum: '1' } } }) };
    const korean = valuesForScope(saved, 'language', 'Korean');
    expect(korean).toMatchObject({ mode: 'language', language: 'Korean' });
    expect(korean.rates.audio.amount).toBe('2.00');
  });

  it('describes a tier as a sentence', () => {
    expect(describeTier({ reasons: 'any', withinHours: 24, fee: { kind: 'percent', value: 50 } })).toBe(
      'Less than 24 hours before the start, for any reason: 50% of the booked time.',
    );
    expect(describeTier({ reasons: ['no-show'], withinHours: 1, fee: { kind: 'fixed', cents: 4000 } })).toBe(
      'Less than 1 hour before the start, for: no-show: a $40.00 fee.',
    );
  });
});
