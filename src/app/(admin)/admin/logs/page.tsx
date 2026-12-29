import type { Metadata } from 'next';

import { CallLogs } from '@/features/logs/call-logs';
import type { RawSearchParams } from '@/lib/logs-params.parse';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Call logs' };

export default async function AdminLogsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireRole('admin');
  return <CallLogs scope={{ kind: 'admin' }} basePath="/admin/logs" searchParams={await searchParams} />;
}
