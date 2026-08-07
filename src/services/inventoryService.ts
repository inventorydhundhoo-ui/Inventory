import { api } from "../lib/axios";
import type { GroupedInventoryItem, InventoryFilters, InventoryItemDetail } from "../types/inventoryItem";

export const inventoryService = {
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
  search: async (filters: InventoryFilters): Promise<InventoryItemDetail[]> => {
    const { data } = await api.get<InventoryItemDetail[]>("/inventory", { params: filters });
    return data;
  },
  getById: async (id: string): Promise<InventoryItemDetail> => {
    const { data } = await api.get<InventoryItemDetail>(`/inventory/${id}`);
    return data;
  },
};
