import { useState } from "react";
import type { ReactNode } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dashboardService } from "../../services/dashboardService";
import { apiErrorMessage } from "../../lib/apiError";
import type { DashboardTask, DashboardTaskPriority, DashboardTaskStatus } from "../../types/dashboard";

const PREVIEW_SIZE = 4;
const EXPANDED_SIZE = 10;
const TITLE_MAX_LENGTH = 200;

const FILTERS: { value: DashboardTaskStatus; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "COMPLETED", label: "Completed" },
];

const PRIORITIES: DashboardTaskPriority[] = ["HIGH", "MEDIUM", "LOW"];

/** Smallest local helper for the shape of bean-validation errors — the shared apiErrorMessage
 *  helper already covers the plain {"error": "..."} case and is reused for that below. */
function apiFieldErrors(error: unknown): Record<string, string> {
  const response = (error as { response?: { data?: { fieldErrors?: Record<string, string> } } } | undefined)
    ?.response;
  return response?.data?.fieldErrors ?? {};
}

function todayLocalIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Parses a "YYYY-MM-DD" string as local calendar-date parts, never through UTC — `new
 *  Date("2026-08-28")` would parse as UTC midnight and can render as the previous/next day
 *  depending on the browser's timezone. */
function parseIsoDateLocal(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDueDateOnly(value: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(
    parseIsoDateLocal(value)
  );
}

function dueDateInfo(dueDate: string): { label: string; overdue: boolean } {
  const due = parseIsoDateLocal(dueDate);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((due.getTime() - todayStart.getTime()) / 86_400_000);
  if (diffDays === 0) return { label: "Today", overdue: false };
  if (diffDays === 1) return { label: "Tomorrow", overdue: false };
  if (diffDays < 0) return { label: `Overdue · ${formatDueDateOnly(dueDate)}`, overdue: true };
  return { label: formatDueDateOnly(dueDate), overdue: false };
}

function priorityLabel(priority: DashboardTaskPriority): string {
  return priority.charAt(0) + priority.slice(1).toLowerCase();
}

function priorityClass(priority: DashboardTaskPriority): string {
  switch (priority) {
    case "HIGH":
      return "border-red-200 bg-red-50 text-red-700";
    case "MEDIUM":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "LOW":
      return "border-green-200 bg-green-50 text-green-700";
  }
}

function emptyMessage(status: DashboardTaskStatus): string {
  if (status === "OPEN") return "No open tasks.";
  if (status === "COMPLETED") return "No completed tasks.";
  return "No tasks yet.";
}

/**
 * Self-contained Task Bar widget: list query, preview/expanded mode, page state, add/edit form
 * state, and all task mutations. Never fetches /overview or /movement. Not rendered from
 * Dashboard.tsx yet — that is Phase 4 scope.
 */
interface DashboardTaskBarProps {
  className?: string;
  compact?: boolean;
}

export function DashboardTaskBar({ className = "", compact = false }: DashboardTaskBarProps = {}) {
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<"preview" | "expanded">("preview");
  const [status, setStatus] = useState<DashboardTaskStatus>("ALL");
  const [page, setPage] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<DashboardTaskPriority>("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  const [completionPendingId, setCompletionPendingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState("");

  const effectiveStatus = mode === "preview" ? "ALL" : status;

  const effectiveSize = mode === "preview" ? PREVIEW_SIZE : EXPANDED_SIZE;

  const tasksQuery = useQuery({
    queryKey: ["dashboard", "tasks", effectiveStatus, page, effectiveSize] as const,
    queryFn: () => dashboardService.getTasks({ status: effectiveStatus, page, size: effectiveSize }),
    placeholderData: keepPreviousData,
  });

  const invalidateTasks = () => queryClient.invalidateQueries({ queryKey: ["dashboard", "tasks"] });

  function closeForm() {
    setFormOpen(false);
    setEditingTaskId(null);
    setTitle("");
    setPriority("MEDIUM");
    setDueDate("");
    setFieldErrors({});
    setFormError("");
  }

  function openAddForm() {
    setEditingTaskId(null);
    setTitle("");
    setPriority("MEDIUM");
    setDueDate(todayLocalIsoDate());
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  }

  function openEditForm(task: DashboardTask) {
    setEditingTaskId(task.id);
    setTitle(task.title);
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: (payload: { title: string; priority: DashboardTaskPriority; dueDate: string }) =>
      editingTaskId ? dashboardService.updateTask(editingTaskId, payload) : dashboardService.createTask(payload),
    onSuccess: () => {
      invalidateTasks();
      closeForm();
    },
    onError: (err: unknown) => {
      const fe = apiFieldErrors(err);
      if (Object.keys(fe).length > 0) {
        setFieldErrors(fe);
        setFormError("");
      } else {
        setFieldErrors({});
        setFormError(apiErrorMessage(err, editingTaskId ? "Failed to update task." : "Failed to create task."));
      }
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saveMutation.isPending) return;
    const trimmedTitle = title.trim();
    const errors: Record<string, string> = {};
    if (!trimmedTitle) errors.title = "Title is required.";
    else if (trimmedTitle.length > TITLE_MAX_LENGTH) errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
    if (!priority) errors.priority = "Priority is required.";
    if (!dueDate) errors.dueDate = "Due date is required.";
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setFormError("");
    saveMutation.mutate({ title: trimmedTitle, priority, dueDate });
  }

  const completionMutation = useMutation({
    mutationFn: ({ taskId, completed }: { taskId: string; completed: boolean }) =>
      dashboardService.setTaskCompletion(taskId, completed),
    onMutate: ({ taskId }) => {
      setCompletionPendingId(taskId);
      setMutationError("");
    },
    onSuccess: () => invalidateTasks(),
    onSettled: () => setCompletionPendingId(null),
    onError: (err: unknown) => setMutationError(apiErrorMessage(err, "Failed to update task.")),
  });

  const deleteMutation = useMutation({
    mutationFn: (taskId: string) => dashboardService.deleteTask(taskId),
    onMutate: (taskId) => {
      setDeletingId(taskId);
      setMutationError("");
    },
    onSuccess: (_data, taskId) => {
      invalidateTasks();
      const rows = tasksQuery.data?.tasks ?? [];
      if (mode === "expanded" && page > 0 && rows.length === 1 && rows[0].id === taskId) {
        setPage((p) => p - 1);
      }
    },
    onSettled: () => setDeletingId(null),
    onError: (err: unknown) => setMutationError(apiErrorMessage(err, "Failed to delete task.")),
  });

  function handleToggleCompletion(task: DashboardTask, completed: boolean) {
    completionMutation.mutate({ taskId: task.id, completed });
  }

  function handleDelete(task: DashboardTask) {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;
    deleteMutation.mutate(task.id);
  }

  function handleStatusChange(next: DashboardTaskStatus) {
    setStatus(next);
    setPage(0);
  }

  function showAll() {
    setMode("expanded");
    setStatus("ALL");
    setPage(0);
  }

  function showPreview() {
    setMode("preview");
    setPage(0);
  }

  const data = tasksQuery.data;
  const rows = data?.tasks ?? [];
  const isInitialLoading = tasksQuery.isLoading;
  const isUpdating = tasksQuery.isFetching && !tasksQuery.isLoading;
  const showFullError = tasksQuery.isError && !data;

  return (
    <section className={`min-w-0 flex flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Task Bar</h3>
          <p className="mt-0.5 text-xs text-gray-500">Your personal to-do list</p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="min-h-[40px] rounded-md bg-gray-900 px-3 text-xs font-semibold text-white hover:bg-gray-800"
        >
          Add Task
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSubmit} className="mt-2.5 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <h4 className="text-xs font-semibold text-gray-900">{editingTaskId ? "Edit task" : "New task"}</h4>

          <label className="mt-3 block text-xs font-medium text-gray-600" htmlFor="task-title">
            Title
          </label>
          <input
            id="task-title"
            type="text"
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
          {fieldErrors.title && <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>}

          <div className={`mt-3 grid grid-cols-1 gap-3 ${compact ? "" : "sm:grid-cols-2"}`}>
            <div>
              <label className="block text-xs font-medium text-gray-600" htmlFor="task-priority">
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as DashboardTaskPriority)}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {priorityLabel(p)}
                  </option>
                ))}
              </select>
              {fieldErrors.priority && <p className="mt-1 text-xs text-red-600">{fieldErrors.priority}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600" htmlFor="task-due-date">
                Due date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              {fieldErrors.dueDate && <p className="mt-1 text-xs text-red-600">{fieldErrors.dueDate}</p>}
            </div>
          </div>

          {formError && (
            <p role="alert" className="mt-3 text-xs text-red-700">
              {formError}
            </p>
          )}

          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="min-h-[40px] rounded-md bg-gray-900 px-4 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saveMutation.isPending ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={closeForm}
              disabled={saveMutation.isPending}
              className="min-h-[40px] rounded-md border border-gray-300 px-4 text-xs font-semibold text-gray-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {mode === "expanded" && (
        <div className="mt-2.5 flex flex-wrap gap-1" role="group" aria-label="Task status filter">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={status === f.value}
              onClick={() => handleStatusChange(f.value)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                status === f.value ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 text-gray-700 hover:bg-gray-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      <div className="mt-2.5 flex-1">
        {isInitialLoading ? (
          <TaskBarSkeleton />
        ) : showFullError ? (
          <div className="rounded-lg border border-red-100 bg-red-50 p-4 text-center text-sm text-red-700">
            Could not load tasks.{" "}
            <button type="button" onClick={() => tasksQuery.refetch()} className="font-semibold underline">
              Retry
            </button>
          </div>
        ) : rows.length === 0 ? (
          <p className="flex h-full items-center justify-center py-4 text-center text-sm text-gray-500">
            {emptyMessage(effectiveStatus)}
          </p>
        ) : (
          <div>
            {rows.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onToggleCompletion={handleToggleCompletion}
                completionPending={completionMutation.isPending && completionPendingId === task.id}
                onEdit={openEditForm}
                onDelete={handleDelete}
                deletePending={deleteMutation.isPending && deletingId === task.id}
                compact={compact}
              />
            ))}
          </div>
        )}

        {tasksQuery.isError && data ? (
          <p className="mt-2 text-xs text-red-600">
            Could not refresh.{" "}
            <button type="button" onClick={() => tasksQuery.refetch()} className="font-semibold underline">
              Retry
            </button>
          </p>
        ) : isUpdating ? (
          <p className="mt-1 text-right text-[11px] text-gray-400">Updating…</p>
        ) : null}

        {mutationError && (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {mutationError}
          </p>
        )}
      </div>

      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 text-xs ${
          compact ? "mt-1.5 pt-1.5" : "mt-2.5 pt-2.5"
        }`}
      >
        {mode === "preview" ? (
          <TaskBarPager
            page={page}
            setPage={setPage}
            totalPages={data?.totalPages ?? 1}
            isFetching={tasksQuery.isFetching}
            hasData={!!data}
            compact={compact}
            trailing={
              <button type="button" onClick={showAll} className="font-semibold text-gray-900 hover:underline">
                View all tasks
              </button>
            }
          />
        ) : (
          <TaskBarPager
            page={page}
            setPage={setPage}
            totalPages={data?.totalPages ?? 1}
            isFetching={tasksQuery.isFetching}
            hasData={!!data}
            compact={compact}
            trailing={
              <button type="button" onClick={showPreview} className="font-semibold text-gray-900 hover:underline">
                Show dashboard preview
              </button>
            }
          />
        )}
      </div>
    </section>
  );
}

function TaskRow({
  task,
  onToggleCompletion,
  completionPending,
  onEdit,
  onDelete,
  deletePending,
  compact = false,
}: {
  task: DashboardTask;
  onToggleCompletion: (task: DashboardTask, completed: boolean) => void;
  completionPending: boolean;
  onEdit: (task: DashboardTask) => void;
  onDelete: (task: DashboardTask) => void;
  deletePending: boolean;
  compact?: boolean;
}) {
  const due = dueDateInfo(task.dueDate);
  // In compact mode the card sits in a narrow desktop column, so the row must always
  // stack — Tailwind's `sm:` breakpoint tracks viewport width, not card width, and
  // would force a cramped side-by-side layout here even though the column is narrow.
  // Compact rows are still always laid out as a row (not gated behind `sm:`), just with
  // the checkbox+title+badges block on the left and Edit/Delete vertically centered on
  // the right, so the row is 2 text-lines tall instead of 3.
  return (
    <div
      className={`flex gap-1 border-b border-gray-100 last:border-b-0 ${
        compact ? "flex-row items-center py-1" : "flex-col py-2 sm:flex-row sm:items-center sm:gap-3"
      }`}
    >
      <div className={`flex items-start gap-3 ${compact ? "flex-1 items-center" : "sm:flex-1 sm:items-center"}`}>
        <input
          type="checkbox"
          aria-label={task.completed ? `Mark "${task.title}" as not completed` : `Mark "${task.title}" as completed`}
          checked={task.completed}
          disabled={completionPending}
          onChange={(e) => onToggleCompletion(task, e.target.checked)}
          className={`shrink-0 rounded border-gray-300 sm:mt-0 ${compact ? "h-4 w-4" : "mt-1 h-5 w-5"}`}
        />
        <div className="min-w-0 flex-1">
          <p className={`break-words text-sm ${task.completed ? "text-gray-400 line-through" : "text-gray-900"}`}>
            {task.title}
          </p>
          <div className={`flex flex-wrap items-center gap-2 ${compact ? "mt-0.5" : "mt-1"}`}>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${priorityClass(task.priority)}`}>
              {priorityLabel(task.priority)}
            </span>
            <span className={`text-[11px] ${due.overdue ? "font-semibold text-red-600" : "text-gray-500"}`}>{due.label}</span>
          </div>
        </div>
      </div>
      <div className={`flex shrink-0 gap-2 ${compact ? "" : "self-end sm:self-auto"}`}>
        <button
          type="button"
          onClick={() => onEdit(task)}
          className={`rounded-md border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 ${
            compact ? "py-1 px-2" : "min-h-[40px] px-3"
          }`}
        >
          Edit
        </button>
        <button
          type="button"
          disabled={deletePending}
          onClick={() => onDelete(task)}
          className={`rounded-md border border-gray-300 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 ${
            compact ? "py-1 px-2" : "min-h-[40px] px-3"
          }`}
        >
          {deletePending ? "Deleting…" : "Delete"}
        </button>
      </div>
    </div>
  );
}

function TaskBarPager({
  page,
  setPage,
  totalPages,
  isFetching,
  hasData,
  trailing,
  compact = false,
}: {
  page: number;
  setPage: (fn: (p: number) => number) => void;
  totalPages: number;
  isFetching: boolean;
  hasData: boolean;
  trailing: ReactNode;
  compact?: boolean;
}) {
  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page === 0 || isFetching}
          onClick={() => setPage((p) => p - 1)}
          className={`rounded-md border border-gray-300 disabled:cursor-not-allowed disabled:opacity-50 ${
            compact ? "py-1 px-2.5" : "min-h-[40px] px-3"
          }`}
        >
          Previous
        </button>
        <span className="text-gray-500">
          Page {page + 1} of {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          disabled={!hasData || page + 1 >= totalPages || isFetching}
          onClick={() => setPage((p) => p + 1)}
          className={`rounded-md border border-gray-300 disabled:cursor-not-allowed disabled:opacity-50 ${
            compact ? "py-1 px-2.5" : "min-h-[40px] px-3"
          }`}
        >
          Next
        </button>
      </div>
      {trailing}
    </>
  );
}

function TaskBarSkeleton() {
  return (
    <div className="animate-pulse space-y-2" aria-hidden="true">
      <div className="h-10 w-full rounded bg-gray-100" />
      <div className="h-10 w-full rounded bg-gray-100" />
      <div className="h-10 w-full rounded bg-gray-100" />
    </div>
  );
}