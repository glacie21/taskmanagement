import 'server-only';
import { TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from '@/lib/db/schema';
import { startOfTodayUTC } from '@/lib/utils';
import { getProjectOptions, type ProjectOption } from './projects';
import { getTaskStatsGroups } from './tasks';

export type StatusCounts = Record<TaskStatus, number>;

export type ProjectStatusRow = StatusCounts & { id: string; name: string; total: number };

export type PriorityRow = { priority: TaskPriority; count: number };

type TaskStatsGroup = Awaited<ReturnType<typeof getTaskStatsGroups>>[number];

export async function getDashboardData(userId: string) {
  const [groups, projectOptions] = await Promise.all([
    getTaskStatsGroups(userId, startOfTodayUTC()),
    getProjectOptions(userId),
  ]);
  return summarizeTasks(groups, projectOptions);
}

/** Susun statistik dashboard dari hasil agregasi database (tanpa akses DB, mudah dites) */
export function summarizeTasks(groups: TaskStatsGroup[], projectOptions: ProjectOption[]) {
  const emptyCounts = (): StatusCounts => ({ TODO: 0, IN_PROGRESS: 0, DONE: 0 });

  const statusCounts = emptyCounts();
  const priorityCounts = Object.fromEntries(TASK_PRIORITIES.map((p) => [p, 0])) as Record<TaskPriority, number>;
  const byProject = new Map<string | null, StatusCounts>();
  let total = 0;
  let overdue = 0;

  for (const group of groups) {
    total += group.total;
    statusCounts[group.status] += group.total;
    if (group.status !== 'DONE') {
      priorityCounts[group.priority] += group.total;
      overdue += group.pastDue;
    }
    const counts = byProject.get(group.projectId) ?? emptyCounts();
    counts[group.status] += group.total;
    byProject.set(group.projectId, counts);
  }

  const toRow = (id: string, name: string, counts: StatusCounts): ProjectStatusRow => ({
    id,
    name,
    ...counts,
    total: TASK_STATUSES.reduce((sum, s) => sum + counts[s], 0),
  });

  const projectRows = projectOptions
    .map((p) => toRow(p.id, p.name, byProject.get(p.id) ?? emptyCounts()))
    .filter((row) => row.total > 0)
    .sort((a, b) => b.total - a.total);

  const unassigned = byProject.get(null);
  if (unassigned) projectRows.push(toRow('none', 'Tanpa proyek', unassigned));

  return {
    total,
    statusCounts,
    overdue,
    completionRate: total ? Math.round((statusCounts.DONE / total) * 100) : 0,
    // Dikembalikan juga agar halaman tidak perlu query daftar proyek lagi
    projects: projectOptions,
    projectCount: projectOptions.length,
    projectRows,
    priorityRows: TASK_PRIORITIES.map((priority) => ({ priority, count: priorityCounts[priority] })),
  };
}
