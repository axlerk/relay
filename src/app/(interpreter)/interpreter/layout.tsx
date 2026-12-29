import type { ReactNode } from 'react';

import { CallSurface } from '@/call/call-surface';
import { requireRole } from '@/lib/session';
import { AppShell } from '@/ui/shell/app-shell';

export default async function InterpreterLayout({ children }: { children: ReactNode }) {
  const session = await requireRole('interpreter');
  return (
    <AppShell session={session}>
      {children}
      {/* A sibling of the pages, so navigating between them never unmounts the call. */}
      <CallSurface name={session.name} />
    </AppShell>
  );
}
