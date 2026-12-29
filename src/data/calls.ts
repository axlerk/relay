import { PERSONAS } from '@/lib/roles';

import { createRandom } from './random';

export const STATUSES = ['completed', 'missed', 'abandoned'] as const;
export type CallStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<CallStatus, string> = {
  completed: 'Completed',
  missed: 'Missed',
  abandoned: 'Abandoned',
};
export const MODALITIES = ['audio', 'video'] as const;
export type Modality = (typeof MODALITIES)[number];

/** The other language of the pair; one side is always English. */
export const LANGUAGES = [
  'Spanish',
  'Mandarin',
  'Vietnamese',
  'Arabic',
  'Portuguese',
  'Russian',
  'Haitian Creole',
  'Somali',
  'Korean',
  'Tagalog',
  'Polish',
  'ASL',
] as const;
export type Language = (typeof LANGUAGES)[number];

export type CallRecord = {
  id: string;
  startedAt: number;
  account: string;
  caller: string;
  interpreter: string;
  language: Language;
  modality: Modality;
  status: CallStatus;
  durationSec: number;
  waitSec: number;
  rating: number | null;
  chargeCents: number;
};

/** Lower-cased text the search box matches against, built once per call. */
const haystacks = new WeakMap<CallRecord, string>();
export function searchText(call: CallRecord): string {
  let text = haystacks.get(call);
  if (text === undefined) {
    text = `${call.id}\n${call.account}\n${call.interpreter}\n${call.caller}`.toLowerCase();
    haystacks.set(call, text);
  }
  return text;
}

/** Invented organisations and people. None of them exists. */
const ACCOUNTS = [
  'Northgate Family Clinic',
  'Harbor Street Legal Aid',
  'Cedar Valley Hospital',
  'Lakemont Schools',
  'Bayline Credit Union',
  'Pine County Courts',
  'Juniper Pediatrics',
  'Old Mill Housing Office',
  'Summit Behavioral Health',
  'Riverbend Urgent Care',
] as const;
const FIRST = ['Amara', 'Bao', 'Camila', 'Dmitri', 'Elif', 'Farah', 'Gustavo', 'Hana', 'Idris', 'Jun', 'Kasia', 'Luz', 'Mateo', 'Nadia', 'Omar', 'Petra'];
const LAST = ['Okafor', 'Tran', 'Reyes', 'Volkov', 'Aydin', 'Haddad', 'Pereira', 'Sato', 'Warsame', 'Park', 'Nowak', 'Santos', 'Castillo', 'Rahimi', 'Bishara', 'Novak'];

export const PER_MINUTE_CENTS: Record<Modality, number> = { audio: 145, video: 195 };

/** A fixed "now", so the data set does not move between builds and tests. */
export const DATA_ANCHOR = Date.UTC(2026, 11, 28, 18, 0, 0);
export const CALL_COUNT = 5000;
const DAY = 86_400_000;

export function chargeFor(modality: Modality, durationSec: number): number {
  return Math.ceil(durationSec / 60) * PER_MINUTE_CENTS[modality];
}

function generate(): CallRecord[] {
  const random = createRandom(20261229);
  const person = () => `${random.pick(FIRST)} ${random.pick(LAST)}`;
  const interpreters = [PERSONAS.interpreter.name, ...Array.from({ length: 35 }, person)];
  const calls: CallRecord[] = [];

  for (let i = 0; i < CALL_COUNT; i++) {
    // Newest first; calls cluster in working hours.
    const day = Math.floor((i / CALL_COUNT) * 120);
    const startedAt = DATA_ANCHOR - day * DAY - random.int(0, 11) * 3_600_000 - random.int(0, 3_599) * 1000;
    const language = random.pick(LANGUAGES);
    const modality: Modality = language === 'ASL' || random.next() < 0.38 ? 'video' : 'audio';
    const roll = random.next();
    const status: CallStatus = roll < 0.86 ? 'completed' : roll < 0.94 ? 'missed' : 'abandoned';
    const completed = status === 'completed';
    const durationSec = completed ? random.int(45, 240) + Math.floor(random.next() ** 2 * 3300) : 0;
    // The demo interpreter works in Spanish, so those calls go to her more often.
    const interpreter =
      language === 'Spanish' && random.next() < 0.3 ? PERSONAS.interpreter.name : random.pick(interpreters);

    calls.push({
      id: `C-${String(482_000 - i * 3 - random.int(0, 2))}`,
      startedAt,
      account: random.pick(ACCOUNTS),
      caller: person(),
      interpreter: status === 'missed' ? '—' : interpreter,
      language,
      modality,
      status,
      durationSec,
      waitSec: status === 'missed' ? random.int(60, 180) : random.int(4, 55),
      rating: completed && random.next() < 0.7 ? random.int(3, 5) : null,
      chargeCents: completed ? chargeFor(modality, durationSec) : 0,
    });
  }
  return calls.sort((a, b) => b.startedAt - a.startedAt);
}

let memo: CallRecord[] | undefined;

/** Built once per server instance, on first use. */
export function allCalls(): CallRecord[] {
  return (memo ??= generate());
}
