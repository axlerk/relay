import { z } from 'zod';

import { LANGUAGES } from '@/data/calls';
import type { Language } from '@/data/calls';

// This schema also runs in the browser, under a CSP without 'unsafe-eval'.
// Zod's compiled fast path probes `new Function`; opt out so nothing is blocked.
z.config({ jitless: true });

/*
 * The rates and cancellation policy, in two shapes:
 *  - form values: what is typed, as strings, one card per cancellation rule;
 *  - the policy: what the product stores, in cents and numbers.
 * One Zod schema turns the first into the second. The browser runs it for
 * inline errors and the server action runs it again before saving.
 */

export const SERVICES = ['audio', 'video', 'scheduled'] as const;
export type Service = (typeof SERVICES)[number];
export const SERVICE_LABEL: Record<Service, string> = {
  audio: 'Audio call',
  video: 'Video call',
  scheduled: 'Scheduled call',
};

export const REASONS = ['client-cancelled', 'no-show', 'rescheduled', 'not-needed', 'duplicate'] as const;
export type Reason = (typeof REASONS)[number];
export const REASON_LABEL: Record<Reason, string> = {
  'client-cancelled': 'Client cancelled',
  'no-show': 'No-show',
  rescheduled: 'Rescheduled',
  'not-needed': 'Interpreter not needed',
  duplicate: 'Duplicate booking',
};

export type RateValues = { amount: string; unit: 'minute' | 'hour'; minimum: string };
export type CardValues = {
  /** Identity for React and for focus; never sent to the policy. */
  key: string;
  reasons: Reason[];
  withinHours: string;
  feeType: 'percent' | 'fixed';
  amount: string;
};
export type RatesFormValues = {
  mode: 'default' | 'language';
  language: string;
  rates: Record<Service, RateValues>;
  inheritCancellation: boolean;
  cards: CardValues[];
};

export type Fee = { kind: 'percent'; value: number } | { kind: 'fixed'; cents: number };
export type Tier = { reasons: Reason[] | 'any'; withinHours: number; fee: Fee };
export type RatesPolicy = {
  scope: { kind: 'default' } | { kind: 'language'; language: Language };
  rates: Record<Service, { cents: number; unit: 'minute' | 'hour'; minimumMinutes: number }>;
  /** `null` means "use the account default" (language mode only). */
  cancellation: Tier[] | null;
};

const MONEY = /^\$?\s*(\d{1,5})(?:\.(\d{1,2}))?$/;

/** "$1.5" → 150. Null when the text is not an amount. */
export function parseMoney(text: string): number | null {
  const match = MONEY.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export const formatCents = (cents: number) => (cents / 100).toFixed(2);

function parseWhole(text: string): number | null {
  return /^\d{1,4}$/.test(text.trim()) ? Number(text.trim()) : null;
}

/** One card → one tier. Picking every reason is stored as "any". */
export function cardToTier(card: CardValues): Tier | null {
  const withinHours = parseWhole(card.withinHours);
  const fee: Fee | null =
    card.feeType === 'percent'
      ? (() => {
          const value = parseWhole(card.amount);
          return value === null ? null : { kind: 'percent', value };
        })()
      : (() => {
          const cents = parseMoney(card.amount);
          return cents === null ? null : { kind: 'fixed', cents };
        })();
  if (withinHours === null || fee === null) return null;
  const reasons = REASONS.filter((reason) => card.reasons.includes(reason));
  return { reasons: reasons.length === REASONS.length ? 'any' : reasons, withinHours, fee };
}

export function tierToCard(tier: Tier, key: string): CardValues {
  return {
    key,
    reasons: tier.reasons === 'any' ? [...REASONS] : tier.reasons,
    withinHours: String(tier.withinHours),
    feeType: tier.fee.kind,
    amount: tier.fee.kind === 'percent' ? String(tier.fee.value) : formatCents(tier.fee.cents),
  };
}

const rateSchema = z.object({
  amount: z.string(),
  unit: z.enum(['minute', 'hour']),
  minimum: z.string(),
});

const cardSchema = z.object({
  key: z.string().max(40),
  reasons: z.array(z.enum(REASONS)).max(REASONS.length),
  withinHours: z.string().max(10),
  feeType: z.enum(['percent', 'fixed']),
  amount: z.string().max(12),
});

const valuesSchema = z.object({
  mode: z.enum(['default', 'language']),
  language: z.string().max(40),
  rates: z.object({ audio: rateSchema, video: rateSchema, scheduled: rateSchema }),
  inheritCancellation: z.boolean(),
  cards: z.array(cardSchema).max(6),
});

export const MAX_CARDS = 6;

/** Form values in, policy out; errors are keyed by the path of the field. */
export const ratesSchema = valuesSchema.transform((values, context): RatesPolicy => {
  const issue = (path: Array<string | number>, message: string) => context.addIssue({ code: 'custom', path, message });
  const languageMode = values.mode === 'language';

  const language = LANGUAGES.find((candidate) => candidate === values.language);
  if (languageMode && !language) issue(['language'], 'Choose the language these rates apply to.');

  const rates = {} as RatesPolicy['rates'];
  for (const service of SERVICES) {
    const { amount, unit, minimum } = values.rates[service];
    const cents = parseMoney(amount);
    const minimumMinutes = parseWhole(minimum);
    if (cents === null || cents === 0) issue(['rates', service, 'amount'], 'Enter a rate above zero, like 1.45.');
    if (minimumMinutes === null || minimumMinutes > 240) {
      issue(['rates', service, 'minimum'], 'Enter whole minutes from 0 to 240.');
    }
    rates[service] = { cents: cents ?? 0, unit, minimumMinutes: minimumMinutes ?? 0 };
  }

  let cancellation: Tier[] | null = null;
  if (!(languageMode && values.inheritCancellation)) {
    cancellation = [];
    const seenHours = new Map<number, number>();
    values.cards.forEach((card, index) => {
      if (card.reasons.length === 0) issue(['cards', index, 'reasons'], 'Pick at least one reason.');
      const hours = parseWhole(card.withinHours);
      if (hours === null || hours < 1 || hours > 720) {
        issue(['cards', index, 'withinHours'], 'Enter whole hours from 1 to 720.');
      } else if (seenHours.has(hours)) {
        issue(['cards', index, 'withinHours'], `Rule ${seenHours.get(hours)! + 1} already covers ${hours} hours.`);
      } else {
        seenHours.set(hours, index);
      }
      const tier = cardToTier(card);
      if (card.feeType === 'percent') {
        const value = parseWhole(card.amount);
        if (value === null || value < 1 || value > 100) issue(['cards', index, 'amount'], 'Enter a whole percent from 1 to 100.');
      } else if (!parseMoney(card.amount)) {
        issue(['cards', index, 'amount'], 'Enter a fee above zero, like 40.00.');
      }
      if (tier) cancellation!.push(tier);
    });
    cancellation.sort((a, b) => a.withinHours - b.withinHours);
  }

  return {
    scope: languageMode && language ? { kind: 'language', language } : { kind: 'default' },
    rates,
    cancellation,
  };
});

export type RatesErrors = Record<string, string>;

export function validateRates(values: RatesFormValues): { policy: RatesPolicy; errors: null } | { policy: null; errors: RatesErrors } {
  const result = ratesSchema.safeParse(values);
  if (result.success) return { policy: result.data, errors: null };
  const errors: RatesErrors = {};
  for (const item of result.error.issues) errors[item.path.join('.')] ??= item.message;
  return { policy: null, errors };
}

export const DEFAULT_VALUES: RatesFormValues = {
  mode: 'default',
  language: '',
  rates: {
    audio: { amount: '1.45', unit: 'minute', minimum: '1' },
    video: { amount: '1.95', unit: 'minute', minimum: '2' },
    scheduled: { amount: '68.00', unit: 'hour', minimum: '60' },
  },
  inheritCancellation: true,
  cards: [
    { key: 'seed-1', reasons: [...REASONS], withinHours: '24', feeType: 'percent', amount: '50' },
    { key: 'seed-2', reasons: ['client-cancelled', 'no-show'], withinHours: '2', feeType: 'percent', amount: '100' },
  ],
};

/** Saved values are kept per scope: "default" or a language. */
export const scopeKey = (values: Pick<RatesFormValues, 'mode' | 'language'>) =>
  values.mode === 'language' && values.language ? values.language : 'default';

export type SavedRates = Record<string, RatesFormValues>;

/** What the form shows for a scope: the saved values, or sensible starting ones. */
export function valuesForScope(saved: SavedRates, mode: RatesFormValues['mode'], language: string): RatesFormValues {
  const base = saved[scopeKey({ mode, language })] ?? saved.default ?? DEFAULT_VALUES;
  return { ...base, mode, language: mode === 'language' ? language : '' };
}

const feeText = (fee: Fee) =>
  fee.kind === 'percent' ? `${fee.value}% of the booked time` : `a $${formatCents(fee.cents)} fee`;

/** The policy as sentences a client could be sent. */
export function describeTier(tier: Tier): string {
  const reasons =
    tier.reasons === 'any' ? 'for any reason' : `for: ${tier.reasons.map((reason) => REASON_LABEL[reason].toLowerCase()).join(', ')}`;
  return `Less than ${tier.withinHours} ${tier.withinHours === 1 ? 'hour' : 'hours'} before the start, ${reasons}: ${feeText(tier.fee)}.`;
}

export function describeRate(rate: RatesPolicy['rates'][Service]): string {
  const minimum = rate.minimumMinutes ? `, ${rate.minimumMinutes} min minimum` : '';
  return `$${formatCents(rate.cents)} per ${rate.unit}${minimum}`;
}

export const savedRatesSchema = z.record(z.string().max(40), valuesSchema);
