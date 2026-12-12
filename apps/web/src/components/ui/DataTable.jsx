import { cn } from '../../utils/cn.js';
import { EmptyState } from './Feedback.jsx';
import { Skeleton } from './Skeleton.jsx';

export function DataTable({
  columns,
  rows,
  getRowKey,
  loading = false,
  skeletonRows = 4,
  emptyTitle = 'No records found',
  emptyDescription,
  emptyIcon,
  emptyAction,
  className,
}) {
  if (!loading && rows.length === 0) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div
      className={cn(
        'overflow-x-auto rounded-md border border-border-subtle bg-surface',
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border-subtle bg-sidebar/70">
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn(
                  'whitespace-nowrap px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-secondary',
                  col.headerClassName,
                )}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {loading
            ? Array.from({ length: skeletonRows }).map((_, idx) => (
                <tr key={`skeleton-${idx}`}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3">
                      <Skeleton className="h-4 w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row, index) => (
                <tr
                  key={getRowKey ? getRowKey(row, index) : index}
                  className="transition-colors hover:bg-elevated/60"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        'whitespace-nowrap px-4 py-3 text-sm text-ink-primary',
                        col.cellClassName,
                      )}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
