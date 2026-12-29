'use client';

import { EmptyState } from '@/ui/bits';
import { Button } from '@/ui/button';

export default function RouteError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <EmptyState title="Something went wrong">
        <p>The page could not be shown. Your data is unchanged.</p>
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
      </EmptyState>
    </main>
  );
}
