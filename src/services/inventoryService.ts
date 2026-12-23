import { api } from "../lib/axios";
import type {
  GroupedInventoryItem,
  InventoryCategorySummary,
  InventoryFilters,
  InventoryItemDetail,
} from "../types/inventoryItem";
import type { ManualSaleDevice } from "../types/manualSale";

export const inventoryService = {
  /** Inventory Overview (View 1) left panel — current available stock per active category. */
  getCategorySummary: async (): Promise<InventoryCategorySummary[]> => {
    const { data } = await api.get<InventoryCategorySummary[]>("/inventory/category-summary");
    return data;
  },
  getGrouped: async (categoryId?: string, status?: string): Promise<GroupedInventoryItem[]> => {
    const { data } = await api.get<GroupedInventoryItem[]>("/inventory/grouped", {
      params: { categoryId: categoryId || undefined, status: status || undefined },
    });
    return data;
  },
  getDevicesForGroup: async (
    categoryId: string,
    manufacturer: string,
    modelVersion: string,
    status?: string
  ): Promise<InventoryItemDetail[]> => {
    const { data } = await api.get<InventoryItemDetail[]>("/inventory/grouped/devices", {
      params: { categoryId, manufacturer, modelVersion, status: status || undefined },
    });
    return data;
  },
  getManualSaleDevices: async (
    categoryId: string, manufacturer: string, modelVersion: string, signal?: AbortSignal,
  ): Promise<ManualSaleDevice[]> => {
    const { data } = await api.get<ManualSaleDevice[]>("/inventory/manual-sale/devices", {
      params: { categoryId, manufacturer, modelVersion },
      signal,
    });
    return data;
  },
  search: async (filters: InventoryFilters): Promise<InventoryItemDetail[]> => {
    const { data } = await api.get<InventoryItemDetail[]>("/inventory", { params: filters });
    return data;
  },
  getById: async (id: string): Promise<InventoryItemDetail> => {
    const { data } = await api.get<InventoryItemDetail>(`/inventory/${id}`);
    return data;
  },
};
