import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DataTable, Pagination } from './data-table';
import type { Column } from './data-table';

type Row = { id: string; name: string; minutes: number };
const rows: Row[] = [
  { id: 'a', name: 'Amara', minutes: 12 },
  { id: 'b', name: 'Bao', minutes: 40 },
];
const columns: Column<Row, 'minutes'>[] = [
  { id: 'name', header: 'Name', cell: (row) => row.name },
  { id: 'minutes', header: 'Minutes', sortKey: 'minutes', align: 'end', cell: (row) => row.minutes },
];
const sortHref = (key: string, direction: string) => `?sort=${key}&dir=${direction}`;

describe('DataTable', () => {
  it('renders a captioned table with one row per record', () => {
    render(<DataTable caption="People" columns={columns} rows={rows} rowKey={(row) => row.id} />);
    const table = screen.getByRole('table', { name: 'People' });
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).getByRole('cell', { name: 'Bao' })).toBeInTheDocument();
  });

  it('makes sortable headers links that flip the active direction', () => {
    const { rerender } = render(
      <DataTable caption="People" columns={columns} rows={rows} rowKey={(row) => row.id} sortHref={sortHref} />,
    );
    const header = screen.getByRole('columnheader', { name: 'Minutes' });
    expect(header).not.toHaveAttribute('aria-sort');
    expect(within(header).getByRole('link')).toHaveAttribute('href', '?sort=minutes&dir=desc');
    expect(within(screen.getByRole('columnheader', { name: 'Name' })).queryByRole('link')).toBeNull();

    rerender(
      <DataTable caption="People" columns={columns} rows={rows} rowKey={(row) => row.id} sortHref={sortHref} sort={{ key: 'minutes', direction: 'desc' }} />,
    );
    expect(header).toHaveAttribute('aria-sort', 'descending');
    expect(within(header).getByRole('link')).toHaveAttribute('href', '?sort=minutes&dir=asc');
  });

  it('marks the current row and shows the empty state', () => {
    const { rerender } = render(
      <DataTable caption="People" columns={columns} rows={rows} rowKey={(row) => row.id} currentRow="b" />,
    );
    expect(screen.getAllByRole('row')[2]).toHaveAttribute('aria-current', 'true');
    rerender(<DataTable caption="People" columns={columns} rows={[]} rowKey={(row) => row.id} empty={<p>No people</p>} />);
    expect(screen.getByText('No people')).toBeInTheDocument();
  });
});

describe('Pagination', () => {
  const href = (page: number) => `?page=${page}`;

  it('shows the range and both directions in the middle', () => {
    render(<Pagination page={3} pageCount={200} total={5000} pageSize={25} href={href} />);
    expect(screen.getByText('51–75 of 5,000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute('href', '?page=2');
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute('href', '?page=4');
  });

  it('has no dead links at the ends', () => {
    const { rerender } = render(<Pagination page={1} pageCount={2} total={30} pageSize={25} href={href} />);
    expect(screen.queryByRole('link', { name: 'Previous' })).toBeNull();
    rerender(<Pagination page={2} pageCount={2} total={30} pageSize={25} href={href} />);
    expect(screen.queryByRole('link', { name: 'Next' })).toBeNull();
    expect(screen.getByText('26–30 of 30')).toBeInTheDocument();
  });
});
