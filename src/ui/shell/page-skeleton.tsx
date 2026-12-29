import { Skeleton } from '../bits';

/** Shown inside the shell while a page's data loads on navigation. */
export function PageSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading</span>
      <Skeleton width="12rem" height="2rem" />
      <div style={{ blockSize: 'var(--space-5)' }} />
      <Skeleton height="5.5rem" />
      <div style={{ blockSize: 'var(--space-4)' }} />
      <Skeleton height="28rem" />
    </div>
  );
}
