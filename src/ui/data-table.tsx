import Link from 'next/link';
import type { ReactNode } from 'react';

import { ButtonLink } from './button';
import { cx } from './cx';
import styles from './data-table.module.css';
import { EmptyState } from './bits';
import { Icon } from './icon';

export type Column<Row, SortKey extends string = never> = {
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** Present when the column can be sorted; the value goes into the URL. */
  sortKey?: SortKey;
  align?: 'start' | 'end';
  /** Let long text wrap instead of widening the table. */
  wrap?: boolean;
  /**
   * The column is hidden while the table itself is narrower than this many
   * rem. Pick the steps so that the columns left at each one fit.
   */
  hideBelow?: 40 | 52 | 60 | 70;
};

type DataTableProps<Row, SortKey extends string> = {
  caption: string;
  columns: ReadonlyArray<Column<Row, SortKey>>;
  rows: ReadonlyArray<Row>;
  rowKey: (row: Row) => string;
  sort?: { key: SortKey; direction: 'asc' | 'desc' };
  /** Builds the URL for sorting by a column. Sorting is a link, not a handler. */
  sortHref?: (key: SortKey, direction: 'asc' | 'desc') => string;
  currentRow?: string;
  empty?: ReactNode;
  footer?: ReactNode;
};

/**
 * A server-rendered table with typed columns. It has no client code: sorting
 * and paging are links, so the state is the URL and the back button works.
 */
export function DataTable<Row, SortKey extends string = never>({
  caption,
  columns,
  rows,
  rowKey,
  sort,
  sortHref,
  currentRow,
  empty,
  footer,
}: DataTableProps<Row, SortKey>) {
  const cellClass = (column: Column<Row, SortKey>) =>
    cx(column.align === 'end' && styles.end, column.wrap && styles.wrap, column.hideBelow && styles[`below${column.hideBelow}`]);

  return (
    <div className={styles.region}>
      <table className={styles.table}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const active = column.sortKey !== undefined && sort?.key === column.sortKey;
              const next = active && sort?.direction === 'desc' ? 'asc' : 'desc';
              return (
                <th
                  key={column.id}
                  scope="col"
                  className={cellClass(column)}
                  aria-sort={active ? (sort?.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {column.sortKey !== undefined && sortHref ? (
                    <Link className={styles.sort} href={sortHref(column.sortKey, next)} scroll={false}>
                      {column.header}
                      <Icon
                        className={styles.sortMark}
                        name={active && sort?.direction === 'asc' ? 'sortUp' : 'sortDown'}
                        size={14}
                      />
                    </Link>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = rowKey(row);
            return (
              <tr key={key} aria-current={key === currentRow ? 'true' : undefined}>
                {columns.map((column) => (
                  <td key={column.id} className={cellClass(column)}>
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length === 0 && (empty ?? <EmptyState title="Nothing to show" />)}
      {footer}
    </div>
  );
}

export const rowLinkClass = styles.rowLink;

type PaginationProps = {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  href: (page: number) => string;
};

export function Pagination({ page, pageCount, total, pageSize, href }: PaginationProps) {
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const number = (n: number) => n.toLocaleString('en-US');
  return (
    <nav className={styles.pagination} aria-label="Pagination">
      <p>
        {number(first)}–{number(last)} of {number(total)}
      </p>
      <div className={styles.pages}>
        {page > 1 ? (
          <ButtonLink href={href(page - 1)} size="small" rel="prev" scroll={false}>
            <Icon name="chevronLeft" size={16} />
            Previous
          </ButtonLink>
        ) : null}
        <span>
          Page {number(page)} of {number(Math.max(pageCount, 1))}
        </span>
        {page < pageCount ? (
          <ButtonLink href={href(page + 1)} size="small" rel="next" scroll={false}>
            Next
            <Icon name="chevronRight" size={16} />
          </ButtonLink>
        ) : null}
      </div>
    </nav>
  );
}
