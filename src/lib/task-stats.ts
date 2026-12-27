export interface TaskCompletionCandidate {
  completed?: boolean | null;
  githubState?: string | null;
  githubPrMerged?: boolean | null;
}

export interface ColumnTaskSummaryInput {
  id: string;
  title?: string | null;
  tasks: TaskCompletionCandidate[];
}

export interface TaskCountSummary {
  totalTasks: number;
  completedTasks: number;
  incompleteTasks: number;
  completionPercent: number;
}

const DONE_COLUMN_RE = /^(done|completed?|closed|finished|resolved)$/i;

export function isDoneColumnTitle(title?: string | null): boolean {
  if (!title) return false;
  return DONE_COLUMN_RE.test(title.trim());
}

export function isTaskCompleted(
  task: TaskCompletionCandidate,
  opts?: {
    columnId?: string | null;
    columnTitle?: string | null;
    doneColumnId?: string | null;
  }
): boolean {
  if (task.completed === true) return true;
  if (task.githubState && task.githubState.toLowerCase() === "closed") {
    return true;
  }
  if (task.githubPrMerged === true) return true;
  if (opts?.doneColumnId && opts.columnId && opts.columnId === opts.doneColumnId) {
    return true;
  }
  if (isDoneColumnTitle(opts?.columnTitle)) return true;
  return false;
}

export function summarizeColumnsTasks(
  columns: ColumnTaskSummaryInput[],
  doneColumnId?: string | null
): TaskCountSummary {
  let totalTasks = 0;
  let completedTasks = 0;

  for (const col of columns) {
    for (const task of col.tasks || []) {
      totalTasks += 1;
      if (
        isTaskCompleted(task, {
          columnId: col.id,
          columnTitle: col.title,
          doneColumnId,
        })
      ) {
        completedTasks += 1;
      }
    }
  }

  const incompleteTasks = Math.max(0, totalTasks - completedTasks);
  const completionPercent =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    totalTasks,
    completedTasks,
    incompleteTasks,
    completionPercent,
  };
}
