import { cn } from '../../utils/cn.js';

export function Skeleton({ className }) {
  return (
    <div
      className={cn('animate-pulse rounded bg-elevated', className)}
      aria-hidden="true"
    />
  );
}
