import { api } from "../lib/axios";
import type {
  BatchSummary,
  DashboardMovementPeriod,
  DashboardMovementResponse,
  DashboardOverview,
  DashboardStats,
  DashboardSummary,
  DashboardTask,
  DashboardTaskCompletionRequest,
  DashboardTaskListParams,
  DashboardTaskPage,
  DashboardTaskRequest,
} from "../types/dashboard";

export const dashboardService = {
  getOverview: async (): Promise<DashboardOverview> => {
    const { data } = await api.get<DashboardOverview>("/dashboard/overview");
    return data;
  },
  getStats: async (): Promise<DashboardStats> => {
    const { data } = await api.get<DashboardStats>("/dashboard/stats");
    return data;
  },
  getSummary: async (): Promise<DashboardSummary> => {
    const { data } = await api.get<DashboardSummary>("/dashboard/summary");
    return data;
  },
  getRecentPurchases: async (): Promise<BatchSummary[]> => {
    const { data } = await api.get<BatchSummary[]>("/dashboard/recent-purchases");
    return data;
  },
  getRecentSales: async (): Promise<BatchSummary[]> => {
    const { data } = await api.get<BatchSummary[]>("/dashboard/recent-sales");
    return data;
  },

  // ---- Phase 3 additions ----

  getMovement: async (period: DashboardMovementPeriod): Promise<DashboardMovementResponse> => {
    const { data } = await api.get<DashboardMovementResponse>("/dashboard/movement", {
      params: { period },
    });
    return data;
  },

  getTasks: async ({ status, page, size }: DashboardTaskListParams): Promise<DashboardTaskPage> => {
    const { data } = await api.get<DashboardTaskPage>("/dashboard/tasks", {
      params: { status, page, size },
    });
    return data;
  },

  createTask: async (request: DashboardTaskRequest): Promise<DashboardTask> => {
    const { data } = await api.post<DashboardTask>("/dashboard/tasks", request);
    return data;
  },

  updateTask: async (taskId: string, request: DashboardTaskRequest): Promise<DashboardTask> => {
    const { data } = await api.put<DashboardTask>(
      `/dashboard/tasks/${encodeURIComponent(taskId)}`,
      request
    );
    return data;
  },

  setTaskCompletion: async (taskId: string, completed: boolean): Promise<DashboardTask> => {
    const body: DashboardTaskCompletionRequest = { completed };
    const { data } = await api.patch<DashboardTask>(
      `/dashboard/tasks/${encodeURIComponent(taskId)}/completion`,
      body
    );
    return data;
  },

  deleteTask: async (taskId: string): Promise<void> => {
    await api.delete(`/dashboard/tasks/${encodeURIComponent(taskId)}`);
  },
};