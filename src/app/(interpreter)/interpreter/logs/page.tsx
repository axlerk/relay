import type { Metadata } from 'next';

import { CallLogs } from '@/features/logs/call-logs';
import type { RawSearchParams } from '@/lib/logs-params.parse';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Call logs' };

export default async function InterpreterLogsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const session = await requireRole('interpreter');
  return (
    <CallLogs
      scope={{ kind: 'interpreter', name: session.name }}
      basePath="/interpreter/logs"
      searchParams={await searchParams}
    />
  );
}
