import { useQueryClient } from "@tanstack/react-query";

/**
 * Canonical set of query keys affected by any mutation that changes purchased/sold/returned
 * stock: a purchase, a sale, a purchase return, a sales return, or a delete. Centralized here
 * so every mutation invalidates the same complete set instead of each page hand-rolling (and
 * inevitably drifting out of sync with) its own partial list.
 */
const INVENTORY_AFFECTED_QUERY_KEYS = [
  "batch-detail",
  "purchase-import-reports",
  "purchase-batches",
  "sales-batch-detail",
  "sales-import-reports",
  "sales-batches",
  "returnable-purchase-items",
  "returnable-sales-items",
  "dashboard",
  "inventory-grouped",
  "inventory-devices",
  "inventory-item",
  "inventory-history-imei",
  "reports",
  "global-search",
] as const;

export function useInvalidateInventoryQueries() {
  const queryClient = useQueryClient();
  return () => {
    INVENTORY_AFFECTED_QUERY_KEYS.forEach((key) =>
      queryClient.invalidateQueries({ queryKey: [key] })
    );
  };
}