import { describe, expect, it, vi } from "vitest";
import { api } from "../lib/axios";
import { dashboardService } from "./dashboardService";
import type { DashboardMovementResponse, DashboardTaskPage } from "../types/dashboard";

vi.mock("../lib/axios", () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe("dashboardService.getMovement", () => {
  it("requests the movement endpoint with the period param", async () => {
    const response: DashboardMovementResponse = { period: "YEAR", purchasedTotal: 0, soldTotal: 0, buckets: [] };
    vi.mocked(api.get).mockResolvedValue({ data: response });
    await dashboardService.getMovement("YEAR");
    expect(api.get).toHaveBeenCalledWith("/dashboard/movement", { params: { period: "YEAR" } });
  });
});

describe("dashboardService task methods", () => {
  it("requests the task list with status/page/size params", async () => {
    const page: DashboardTaskPage = {
      tasks: [], page: 0, size: 5, totalElements: 0, totalPages: 0, remainingCount: 0, completedCount: 0,
    };
    vi.mocked(api.get).mockResolvedValue({ data: page });
    await dashboardService.getTasks({ status: "OPEN", page: 1, size: 10 });
    expect(api.get).toHaveBeenCalledWith("/dashboard/tasks", { params: { status: "OPEN", page: 1, size: 10 } });
  });

  it("posts a create request with the trimmed task body", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: "1" } });
    await dashboardService.createTask({ title: "Call supplier", priority: "HIGH", dueDate: "2026-08-28" });
    expect(api.post).toHaveBeenCalledWith("/dashboard/tasks", {
      title: "Call supplier", priority: "HIGH", dueDate: "2026-08-28",
    });
  });

  it("sends an update request to the URL-encoded task id", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { id: "task 1" } });
    await dashboardService.updateTask("task 1", { title: "Call supplier", priority: "LOW", dueDate: "2026-08-29" });
    expect(api.put).toHaveBeenCalledWith("/dashboard/tasks/task%201", {
      title: "Call supplier", priority: "LOW", dueDate: "2026-08-29",
    });
  });

  it("sends the completion boolean to the encoded task id", async () => {
    vi.mocked(api.patch).mockResolvedValue({ data: { id: "task 1", completed: true } });
    await dashboardService.setTaskCompletion("task 1", true);
    expect(api.patch).toHaveBeenCalledWith("/dashboard/tasks/task%201/completion", { completed: true });
  });

  it("sends a delete request to the encoded task id with no response body expected", async () => {
    vi.mocked(api.delete).mockResolvedValue({ status: 204 });
    await expect(dashboardService.deleteTask("task 1")).resolves.toBeUndefined();
    expect(api.delete).toHaveBeenCalledWith("/dashboard/tasks/task%201");
  });
});