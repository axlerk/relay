import type { ReactNode } from 'react';

import { requireRole } from '@/lib/session';
import { AppShell } from '@/ui/shell/app-shell';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireRole('admin');
  return <AppShell session={session}>{children}</AppShell>;
}
