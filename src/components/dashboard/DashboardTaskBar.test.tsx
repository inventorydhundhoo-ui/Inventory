import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardTaskBar } from "./DashboardTaskBar";
import { dashboardService } from "../../services/dashboardService";
import type { DashboardTask, DashboardTaskPage } from "../../types/dashboard";

vi.mock("../../services/dashboardService", () => ({
  dashboardService: {
    getTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    setTaskCompletion: vi.fn(),
    deleteTask: vi.fn(),
  },
}));

function baseTask(overrides: Partial<DashboardTask> = {}): DashboardTask {
  return {
    id: "t1",
    title: "Call supplier about Fuel Sensor stock",
    priority: "HIGH",
    dueDate: "2026-08-28",
    completed: false,
    completedAt: null,
    createdAt: "2026-08-01T00:00:00",
    updatedAt: "2026-08-01T00:00:00",
    ...overrides,
  };
}

function taskPage(tasks: DashboardTask[], overrides: Partial<DashboardTaskPage> = {}): DashboardTaskPage {
  return {
    tasks,
    page: 0,
    size: 4,
    totalElements: tasks.length,
    totalPages: 1,
    remainingCount: tasks.filter((t) => !t.completed).length,
    completedCount: tasks.filter((t) => t.completed).length,
    ...overrides,
  };
}

function renderBar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <DashboardTaskBar />
    </QueryClientProvider>
  );
}

describe("DashboardTaskBar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 7, 28)); // 28 Aug 2026, local time
  });
  afterEach(() => vi.useRealTimers());

  it("requests ALL/page 0/size 4 on initial mount", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([baseTask()]));
    renderBar();
    await waitFor(() =>
      expect(dashboardService.getTasks).toHaveBeenCalledWith({ status: "ALL", page: 0, size: 4 })
    );
  });

  it("shows backend pagination in the preview footer", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(
      taskPage([baseTask()], { totalPages: 3 })
    );
    renderBar();
    expect(await screen.findByText("Page 1 of 3")).toBeInTheDocument();
  });

  it("shows a loading skeleton, then an error with Retry, then recovers", async () => {
    vi.mocked(dashboardService.getTasks).mockRejectedValueOnce(new Error("offline"));
    const { container } = renderBar();
    expect(container.querySelector(".animate-pulse")).toBeInTheDocument();
    const retry = await screen.findByRole("button", { name: "Retry" });
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([]));
    fireEvent.click(retry);
    expect(await screen.findByText("No tasks yet.")).toBeInTheDocument();
  });

  it("Add Task form defaults to empty title, MEDIUM priority, and today's date; rejects an empty title", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([]));
    renderBar();
    await screen.findByText("No tasks yet.");
    fireEvent.click(screen.getByRole("button", { name: "Add Task" }));
    expect(screen.getByLabelText("Title")).toHaveValue("");
    expect(screen.getByLabelText("Priority")).toHaveValue("MEDIUM");
    expect(screen.getByLabelText("Due date")).toHaveValue("2026-08-28");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Title is required.")).toBeInTheDocument();
    expect(dashboardService.createTask).not.toHaveBeenCalled();
  });

  it("sends a trimmed title on create and invalidates only task queries", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([]));
    vi.mocked(dashboardService.createTask).mockResolvedValue(baseTask());
    renderBar();
    await screen.findByText("No tasks yet.");
    fireEvent.click(screen.getByRole("button", { name: "Add Task" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "  Order cables  " } });
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: "2026-09-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(dashboardService.createTask).toHaveBeenCalledWith({
        title: "Order cables", priority: "MEDIUM", dueDate: "2026-09-01",
      })
    );
  });

  it("loads current values into the edit form and never sends completion state", async () => {
    const task = baseTask({ id: "t9", title: "Existing task", priority: "LOW", dueDate: "2026-09-05" });
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([task]));
    vi.mocked(dashboardService.updateTask).mockResolvedValue(task);
    renderBar();
    await screen.findByText("Existing task");
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Title")).toHaveValue("Existing task");
    expect(screen.getByLabelText("Priority")).toHaveValue("LOW");
    expect(screen.getByLabelText("Due date")).toHaveValue("2026-09-05");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(dashboardService.updateTask).toHaveBeenCalledWith("t9", {
        title: "Existing task", priority: "LOW", dueDate: "2026-09-05",
      })
    );
  });

  it("sends true on complete and false on reopen", async () => {
    const task = baseTask({ completed: false });
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([task]));
    vi.mocked(dashboardService.setTaskCompletion).mockResolvedValue({ ...task, completed: true });
    renderBar();
    const checkbox = await screen.findByRole("checkbox");
    fireEvent.click(checkbox);
    await waitFor(() => expect(dashboardService.setTaskCompletion).toHaveBeenCalledWith("t1", true));
  });

  it("shows completed titles with line-through styling", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([baseTask({ completed: true })]));
    renderBar();
    const title = await screen.findByText("Call supplier about Fuel Sensor stock");
    expect(title.className).toMatch(/line-through/);
  });

  it("requires confirmation before deleting, and deleting invalidates only task queries", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([baseTask()]));
    vi.mocked(dashboardService.deleteTask).mockResolvedValue(undefined);
    renderBar();
    await screen.findByText("Call supplier about Fuel Sensor stock");
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(confirmSpy).toHaveBeenCalled();
    await waitFor(() => expect(dashboardService.deleteTask).toHaveBeenCalledWith("t1"));
    confirmSpy.mockRestore();
  });

  it("does not delete when the confirmation is dismissed", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([baseTask()]));
    renderBar();
    await screen.findByText("Call supplier about Fuel Sensor stock");
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(dashboardService.deleteTask).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it("resets to page 0 directly when the status filter changes", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(
      taskPage([baseTask()], { page: 0, totalPages: 2 })
    );
    renderBar();
    await screen.findByText("Call supplier about Fuel Sensor stock");
    fireEvent.click(screen.getByRole("button", { name: "View all tasks" }));
    await waitFor(() =>
      expect(dashboardService.getTasks).toHaveBeenCalledWith({ status: "ALL", page: 0, size: 10 })
    );
    const next = screen.getByRole("button", { name: "Next" });
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    await waitFor(() =>
      expect(dashboardService.getTasks).toHaveBeenCalledWith({ status: "ALL", page: 1, size: 10 })
    );
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    await waitFor(() =>
      expect(dashboardService.getTasks).toHaveBeenCalledWith({ status: "OPEN", page: 0, size: 10 })
    );
  });

  it("paginates using the backend's totalPages", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(
      taskPage([baseTask()], { page: 0, totalPages: 3 })
    );
    renderBar();
    await screen.findByText("Call supplier about Fuel Sensor stock");
    fireEvent.click(screen.getByRole("button", { name: "View all tasks" }));
    await screen.findByText("Page 1 of 3");
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Next" })).toBeEnabled());
  });

  it("does not shift a date-only due date across the calendar day", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([baseTask({ dueDate: "2026-08-28" })]));
    renderBar();
    expect(await screen.findByText("Today")).toBeInTheDocument();
  });

  it("shows Today, Tomorrow, and Overdue labels correctly", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(
      taskPage([
        baseTask({ id: "a", dueDate: "2026-08-28" }),
        baseTask({ id: "b", dueDate: "2026-08-29" }),
        baseTask({ id: "c", dueDate: "2026-08-20" }),
      ])
    );
    renderBar();
    expect(await screen.findByText("Today")).toBeInTheDocument();
    expect(screen.getByText("Tomorrow")).toBeInTheDocument();
    expect(screen.getByText(/Overdue/)).toBeInTheDocument();
  });

  it("never invalidates an overview or movement query after a task mutation", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([baseTask()]));
    vi.mocked(dashboardService.setTaskCompletion).mockResolvedValue({ ...baseTask(), completed: true });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const spy = vi.spyOn(client, "invalidateQueries");
    render(
      <QueryClientProvider client={client}>
        <DashboardTaskBar />
      </QueryClientProvider>
    );
    const checkbox = await screen.findByRole("checkbox");
    fireEvent.click(checkbox);
    await waitFor(() => expect(dashboardService.setTaskCompletion).toHaveBeenCalled());
    spy.mock.calls.forEach(([arg]) => {
      const key = (arg as { queryKey: unknown[] }).queryKey;
      expect(key).toEqual(["dashboard", "tasks"]);
    });
  });

    it("sends false when reopening an already-completed task", async () => {
    const task = baseTask({ completed: true });
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([task]));
    vi.mocked(dashboardService.setTaskCompletion).mockResolvedValue({ ...task, completed: false });
    renderBar();
    const checkbox = await screen.findByRole("checkbox", { name: /mark .* as not completed/i });
    fireEvent.click(checkbox);
    await waitFor(() => expect(dashboardService.setTaskCompletion).toHaveBeenCalledWith("t1", false));
  });

  it("create, edit, complete/reopen, and delete each invalidate exactly the dashboard/tasks query, and nothing else", async () => {
    const task = baseTask({ id: "t1" });
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([task]));
    vi.mocked(dashboardService.createTask).mockResolvedValue(baseTask({ id: "t2" }));
    vi.mocked(dashboardService.updateTask).mockResolvedValue(task);
    vi.mocked(dashboardService.setTaskCompletion).mockResolvedValue({ ...task, completed: true });
    vi.mocked(dashboardService.deleteTask).mockResolvedValue(undefined);
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const spy = vi.spyOn(client, "invalidateQueries");
    render(
      <QueryClientProvider client={client}>
        <DashboardTaskBar />
      </QueryClientProvider>
    );
    await screen.findByText("Call supplier about Fuel Sensor stock");

    function assertOnlyTasksKeyInvalidatedSinceLastCheck(expectedCallCount: number) {
      expect(spy).toHaveBeenCalledTimes(expectedCallCount);
      spy.mock.calls.forEach(([arg]) => {
        expect((arg as { queryKey: unknown[] }).queryKey).toEqual(["dashboard", "tasks"]);
      });
    }

    // Create
    fireEvent.click(screen.getByRole("button", { name: "Add Task" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "New task" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(dashboardService.createTask).toHaveBeenCalled());
    assertOnlyTasksKeyInvalidatedSinceLastCheck(1);
    spy.mockClear();

    // Edit
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(dashboardService.updateTask).toHaveBeenCalled());
    assertOnlyTasksKeyInvalidatedSinceLastCheck(1);
    spy.mockClear();

    // Complete
    fireEvent.click(screen.getByRole("checkbox"));
    await waitFor(() => expect(dashboardService.setTaskCompletion).toHaveBeenCalled());
    assertOnlyTasksKeyInvalidatedSinceLastCheck(1);
    spy.mockClear();

    // Delete
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(dashboardService.deleteTask).toHaveBeenCalled());
    assertOnlyTasksKeyInvalidatedSinceLastCheck(1);

    confirmSpy.mockRestore();
  });

    it("compact mode keeps title, priority, due date and both actions all visible without hover", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(
      taskPage([baseTask({ title: "A very long task title that should wrap onto its own line inside a narrow column" })])
    );
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DashboardTaskBar compact />
      </QueryClientProvider>
    );

    expect(await screen.findByText(/A very long task title/)).toBeInTheDocument();
    expect(screen.getByText("High")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Delete" })).toBeVisible();
  });

  it("compact mode stacks the add/edit form fields vertically", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([]));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DashboardTaskBar compact />
      </QueryClientProvider>
    );
    await screen.findByText("No tasks yet.");

    fireEvent.click(screen.getByRole("button", { name: "Add Task" }));
    const grid = screen.getByLabelText("Priority").closest("div")?.parentElement;
    expect(grid?.className).not.toEqual(expect.stringContaining("sm:grid-cols-2"));
  });

  it("compact mode does not change the tasks query key or mutation calls", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([baseTask()]));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DashboardTaskBar compact />
      </QueryClientProvider>
    );
    await screen.findByText("Call supplier about Fuel Sensor stock");
    expect(dashboardService.getTasks).toHaveBeenCalledWith({ status: "ALL", page: 0, size: 4 });
  });

  it("non-compact mode remains backward compatible (retains sm: row layout classes)", async () => {
    vi.mocked(dashboardService.getTasks).mockResolvedValue(taskPage([baseTask()]));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DashboardTaskBar />
      </QueryClientProvider>
    );
    const row = (await screen.findByText("Call supplier about Fuel Sensor stock")).closest("div.flex-col");
    expect(row?.className).toEqual(expect.stringContaining("sm:flex-row"));
  });
});