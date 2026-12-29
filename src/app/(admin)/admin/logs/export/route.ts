import { STATUS_LABEL } from '@/data/calls';
import { EXPORT_LIMIT, filterCalls } from '@/data/query';
import { callsWithRecorded } from '@/data/recorded-calls';
import { toCsv } from '@/lib/csv';
import { parseLogsParams } from '@/lib/logs-params.parse';
import { getSession } from '@/lib/session';

const HEADER = ['Call', 'Started (UTC)', 'Account', 'Caller', 'Interpreter', 'Language', 'Type', 'Status', 'Wait (s)', 'Length (s)', 'Rating', 'Charge (USD)'];

/** The same filters as the screen, as a CSV download of up to EXPORT_LIMIT rows. */
export async function GET(request: Request) {
  const session = await getSession();
  if (session?.role !== 'admin') return new Response('Forbidden', { status: 403 });

  const url = new URL(request.url);
  // Own properties only: a parameter named "constructor" must not find Object.prototype.
  const raw = Object.fromEntries([...new Set(url.searchParams.keys())].map((key) => [key, url.searchParams.getAll(key)]));
  const calls = filterCalls(await callsWithRecorded(), parseLogsParams(raw)).slice(0, EXPORT_LIMIT);

  const csv = toCsv(
    HEADER,
    calls.map((call) => [
      call.id,
      new Date(call.startedAt).toISOString(),
      call.account,
      call.caller,
      call.interpreter,
      call.language,
      call.modality,
      STATUS_LABEL[call.status],
      call.waitSec,
      call.durationSec,
      call.rating,
      (call.chargeCents / 100).toFixed(2),
    ]),
  );

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="relay-calls.csv"',
      'Cache-Control': 'private, no-store',
    },
  });
}
