import { PRIORITY_LABELS } from '@/lib/constants';
import type { TaskPriority } from '@/lib/db/schema';
import { cn } from '@/lib/utils';

const base =
  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset';

const priorityStyles: Record<TaskPriority, string> = {
  LOW: 'bg-zinc-50 text-zinc-600 ring-zinc-200 dark:bg-zinc-800/60 dark:text-zinc-400 dark:ring-zinc-700',
  MEDIUM:
    'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  HIGH: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30',
};

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return <span className={cn(base, priorityStyles[priority])}>{PRIORITY_LABELS[priority]}</span>;
}
