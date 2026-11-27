import type { KeyboardEvent, ReactNode } from 'react';
import { EmptyState, Loading } from './Feedback';

export type Column<T> = {
  key: string;
  header: ReactNode;
  render?: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
};

type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  empty?: ReactNode;
  rowClassName?: (row: T) => string;
};

function cellValue(value: unknown): ReactNode {
  if (value == null || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export default function DataTable<T extends object>({
  columns,
  rows,
  rowKey,
  onRowClick,
  loading = false,
  empty = 'Nenhum registro encontrado.',
  rowClassName,
}: DataTableProps<T>) {
  if (loading && rows.length === 0) return <Loading />;
  if (rows.length === 0) return <EmptyState>{empty}</EmptyState>;

  function handleKey(event: KeyboardEvent<HTMLTableRowElement>, row: T) {
    if (onRowClick && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      onRowClick(row);
    }
  }

  return (
    <div className="data-table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={column.align ? `align-${column.align}` : undefined}>{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={rowKey(row, index)}
              className={[onRowClick ? 'clickable' : '', rowClassName?.(row) ?? ''].join(' ').trim() || undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={onRowClick ? (event) => handleKey(event, row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={[column.align ? `align-${column.align}` : '', column.className ?? ''].join(' ').trim() || undefined}
                >
                  {column.render ? column.render(row) : cellValue((row as Record<string, unknown>)[column.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
