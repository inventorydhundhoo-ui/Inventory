import { useQueryClient } from "@tanstack/react-query";

type QueryKeyRoot = string | readonly string[];

/**
 * Canonical set of query keys affected by any mutation that changes purchased/sold/returned
 * stock: a purchase, a sale, a purchase return, a sales return, a delete, or an adjustment.
 * Centralized here so every mutation invalidates the same complete set instead of each page
 * hand-rolling (and inevitably drifting out of sync with) its own partial list.
 *
 * Roots are matched as query-key prefixes (TanStack Query's default partial-match behavior for
 * invalidateQueries), so a single-string root like "dashboard" invalidates every query whose key
 * starts with ["dashboard", ...], and a multi-part root like ["purchase-return", "events"]
 * invalidates every query whose key starts with that exact prefix without touching sibling roots
 * such as ["purchase-return", "preview"].
 *
 * This hook is the single frontend authority for the Return Events list and Return eligibility
 * roots too. Callers that already invoke this hook after a successful Confirm/Revert/creation
 * must not separately invalidate ["purchase-return", ...] / ["sales-return", ...] keys — doing
 * so would invalidate the same query twice for no benefit.
 */
const INVENTORY_AFFECTED_QUERY_KEYS: readonly QueryKeyRoot[] = [
  "batch-detail",
  "purchase-import-reports",
  "purchase-batches",
  "sales-batch-detail",
  "sales-import-reports",
  "sales-batches",
  "returnable-purchase-items",
  "returnable-sales-items",
  ["purchase-return", "eligible-partners"],
  ["purchase-return", "eligible-invoices"],
  ["purchase-return", "eligible-batches"],
  ["purchase-return", "preview"],
  ["purchase-return", "events"],
  ["sales-return", "eligible-partners"],
  ["sales-return", "eligible-invoices"],
  ["sales-return", "eligible-batches"],
  ["sales-return", "preview"],
  ["sales-return", "events"],
  "dashboard",
  "inventory-category-summary",
  "inventory-models",
  "inventory-devices",
  "inventory-grouped",
  "inventory-available-devices",
  "device-details",
  "device-complete-history",
  "inventory-recent-activity",
  "adjustments",
  "adjustment-detail",
  "reports",
  "global-search",
  "warranty-monitor",
];

export function useInvalidateInventoryQueries() {
  const queryClient = useQueryClient();
  return () => {
    INVENTORY_AFFECTED_QUERY_KEYS.forEach((root) =>
      queryClient.invalidateQueries({ queryKey: Array.isArray(root) ? [...root] : [root] })
    );
  };
}
