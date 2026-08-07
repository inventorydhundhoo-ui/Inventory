import { api } from "../lib/axios";
import type { BatchSummary, DashboardStats, DashboardSummary } from "../types/dashboard";

export const dashboardService = {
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
};