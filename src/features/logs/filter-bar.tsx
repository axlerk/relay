'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOptimistic, useState, useTransition } from 'react';

import { LANGUAGES, MODALITIES, STATUS_LABEL, STATUSES } from '@/data/calls';
import type { CallStatus } from '@/data/calls';
import { hasFilters, logsQuery, withParams } from '@/lib/logs-params';
import type { LogsParams } from '@/lib/logs-params';
import { Button } from '@/ui/button';
import { Chip, Chips } from '@/ui/choice';
import { AffixInput, Field, FieldGroup, Input, Select } from '@/ui/field';
import { Icon } from '@/ui/icon';

import styles from './logs.module.css';

type FilterBarProps = {
  basePath: string;
  /** The parsed URL. It is the only source of truth for every control here. */
  params: LogsParams;
  statusCounts: Record<CallStatus, number>;
  total: number;
};

/**
 * Filters for the call logs. The controls are bound to the URL: a change
 * writes one new URL (filter and page together) and the server answers with
 * new rows. `useOptimistic` shows the choice at once while that is in flight.
 *
 * It is also a plain GET form, so it works before JavaScript loads.
 */
export function FilterBar({ basePath, params, statusCounts, total }: FilterBarProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(params);

  // The search box is typed into, so it keeps a draft; it follows the URL
  // again whenever the URL's value changes (submit, back button, "Clear").
  const [draft, setDraft] = useState(params.q);
  const [syncedQ, setSyncedQ] = useState(params.q);
  if (params.q !== syncedQ) {
    setSyncedQ(params.q);
    setDraft(params.q);
  }

  function apply(patch: Partial<LogsParams>) {
    const next = withParams(shown, patch);
    startTransition(() => {
      setShown(next);
      router.replace(basePath + logsQuery(next), { scroll: false });
    });
  }

  const toggleStatus = (status: CallStatus, on: boolean) =>
    apply({ status: STATUSES.filter((s) => (s === status ? on : shown.status.includes(s))) });

  return (
    <form
      className={styles.filters}
      action={basePath}
      method="get"
      role="search"
      aria-label="Filter calls"
      data-pending={pending}
      onSubmit={(event) => {
        event.preventDefault();
        apply({ q: draft.trim() });
      }}
    >
      <Field className={styles.search} label="Search" description="Call ID, account or person. Press Enter to search.">
          <AffixInput
            mark={<Icon name="search" size={16} />}
            name="q"
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={60}
            autoComplete="off"
          />
      </Field>
      <Field label="Type">
        <Select
          name="modality"
          value={shown.modality ?? ''}
          onChange={(event) => apply({ modality: MODALITIES.find((value) => value === event.target.value) })}
        >
          <option value="">All types</option>
          <option value="audio">Audio</option>
          <option value="video">Video</option>
        </Select>
      </Field>
      <Field label="Language">
        <Select
          name="language"
          value={shown.language ?? ''}
          onChange={(event) => apply({ language: LANGUAGES.find((value) => value === event.target.value) })}
        >
          <option value="">All languages</option>
          {LANGUAGES.map((language) => (
            <option key={language}>{language}</option>
          ))}
        </Select>
      </Field>
      <Field label="From">
        <Input
          name="from"
          type="date"
          value={shown.from ?? ''}
          max={shown.to}
          onChange={(event) => apply({ from: event.target.value || undefined })}
        />
      </Field>
      <Field label="To">
        <Input
          name="to"
          type="date"
          value={shown.to ?? ''}
          min={shown.from}
          onChange={(event) => apply({ to: event.target.value || undefined })}
        />
      </Field>

      <FieldGroup legend="Status" className={styles.statuses}>
        <Chips>
          {STATUSES.map((status) => (
            <Chip
              key={status}
              name="status"
              value={status}
              count={statusCounts[status]}
              checked={shown.status.includes(status)}
              onChange={(event) => toggleStatus(status, event.target.checked)}
            >
              {STATUS_LABEL[status]}
            </Chip>
          ))}
        </Chips>
      </FieldGroup>

      {shown.sort !== 'started' && <input type="hidden" name="sort" value={shown.sort} />}
      {shown.dir !== 'desc' && <input type="hidden" name="dir" value={shown.dir} />}

      <div className={styles.filterFoot}>
        <p role="status">
          {total.toLocaleString('en-US')} {total === 1 ? 'call' : 'calls'}
        </p>
        {hasFilters(shown) && (
          <Link href={basePath} replace scroll={false} onClick={() => setDraft('')}>
            Clear filters
          </Link>
        )}
        <noscript>
          <Button type="submit" size="small">
            Apply filters
          </Button>
        </noscript>
      </div>
    </form>
  );
}
