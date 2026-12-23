import { api } from "../lib/axios";
import type {
  ActivityFilterType,
  ActivityPage,
  InventoryTransactionEntry,
  ProductActivityHistory,
} from "../types/inventoryTransaction";

export const inventoryTransactionService = {
  /** Inventory Overview (View 1) right panel. Bounded, server-side grouped pagination —
   *  defaults to the last 7 days / ALL / page 0 / size 6 per the redesign spec. */
  getRecentActivity: async (
    days = 7,
    type: ActivityFilterType = "ALL",
    page = 0,
    size = 6
  ): Promise<ActivityPage> => {
    const { data } = await api.get<ActivityPage>("/inventory-history/recent-activity", {
      params: { days, type, page, size },
    });
    return data;
  },
  getByImei: async (imei: string): Promise<InventoryTransactionEntry[]> => {
    const { data } = await api.get<InventoryTransactionEntry[]>(`/inventory-history/by-imei/${imei}`);
    return data;
  },
  /** days=30 (default) for the drawer's default window; pass 0 for complete history. */
  getByProduct: async (
    categoryId: string,
    manufacturer: string,
    model: string,
    days = 30
  ): Promise<ProductActivityHistory> => {
    const { data } = await api.get<ProductActivityHistory>("/inventory-history/by-product", {
      params: { categoryId, manufacturer, model, days },
    });
    return data;
  },
};