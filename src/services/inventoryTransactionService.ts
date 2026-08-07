import { api } from "../lib/axios";
import type { InventoryTransactionEntry, ProductActivityHistory } from "../types/inventoryTransaction";

export const inventoryTransactionService = {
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