import type { Metadata } from 'next';

import { RatesForm } from '@/features/rates/rates-form';
import { readSavedRates } from '@/features/rates/store';
import { requireRole } from '@/lib/session';
import { PageHeader } from '@/ui/shell/app-shell';

export const metadata: Metadata = { title: 'Rates' };

export default async function RatesPage() {
  await requireRole('admin');
  return (
    <>
      <PageHeader
        title="Rates and cancellation"
        lede="What an account pays per call, and what it pays for cancelling a scheduled call late."
      />
      <RatesForm saved={await readSavedRates()} />
    </>
  );
}
