import { connection } from 'next/server';

import { EmptyState } from '@/ui/bits';
import { ButtonLink } from '@/ui/button';

/*
 * Rendered per request, like every other page: a prerendered document has no
 * nonce on its scripts, and the Content-Security-Policy would block them.
 */
export default async function NotFound() {
  await connection();
  return (
    <main>
      <EmptyState title="This page does not exist">
        <p>The address may be mistyped, or the page has moved.</p>
        <ButtonLink href="/" variant="primary">
          Back to Relay
        </ButtonLink>
      </EmptyState>
    </main>
  );
}
