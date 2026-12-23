import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Inventory from "./Inventory";
import { inventoryService } from "../services/inventoryService";
import { inventoryTransactionService } from "../services/inventoryTransactionService";
import { productCategoryService } from "../services/productCategoryService";
import type { GroupedInventoryItem, InventoryCategorySummary } from "../types/inventoryItem";

vi.mock("../services/inventoryService", () => ({
  inventoryService: {
    getCategorySummary: vi.fn(),
    getGrouped: vi.fn(),
    getDevicesForGroup: vi.fn(),
    search: vi.fn(),
    getById: vi.fn(),
  },
}));

vi.mock("../services/inventoryTransactionService", () => ({
  inventoryTransactionService: {
    getRecentActivity: vi.fn(),
    getByImei: vi.fn(),
    getByProduct: vi.fn(),
  },
}));

vi.mock("../services/productCategoryService", () => ({
  productCategoryService: {
    getAll: vi.fn(),
    getById: vi.fn(),
    getManufacturers: vi.fn(),
    getModels: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    toggleActive: vi.fn(),
    remove: vi.fn(),
  },
}));

const categories: InventoryCategorySummary[] = [
  { categoryId: "cat-1", categoryName: "GPS Trackers", availableQuantity: 42 },
];

function group(overrides: Partial<GroupedInventoryItem> = {}): GroupedInventoryItem {
  return {
    productCategoryId: "cat-1",
    productCategoryName: "GPS Trackers",
    manufacturer: "Acme",
    modelVersion: "X1",
    imeiRequired: true,
    availableCount: 2,
    soldCount: 0,
    pendingStockReconciliation: false,
    lowStockThreshold: 5,
    stockDifference: 3,
    salesInvoiceNumber: null,
    salesBatchId: null,
    customerName: null,
    saleDate: null,
    status: "LOW_STOCK",
    ...overrides,
  };
}

function renderInventory(initialPath: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/inventory/categories/:categoryId" element={<Inventory />} />
          <Route path="/inventory/categories/:categoryId/model" element={<Inventory />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(inventoryService.getCategorySummary).mockResolvedValue(categories);
  vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue({
    content: [],
    page: 0,
    size: 6,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  });
  vi.mocked(productCategoryService.getById).mockResolvedValue({
    id: "cat-1",
    name: "GPS Trackers",
    description: null,
    manufacturers: [],
    manufacturersCount: 0,
    modelsCount: 0,
    imeiRequired: true,
    active: true,
    setupIncomplete: false,
    createdAt: "2026-08-01T00:00:00Z",
    updatedAt: "2026-08-01T00:00:00Z",
  });
});

describe("Inventory dashboard status filter contract", () => {
  it("renders the normal overview and does not request grouped status filtering at /inventory", async () => {
    renderInventory("/inventory");
    await screen.findByText("GPS Trackers");
    expect(inventoryService.getCategorySummary).toHaveBeenCalledTimes(1);
    expect(inventoryService.getGrouped).not.toHaveBeenCalled();
  });

  it("runs exactly one grouped query for LOW_STOCK and skips the category-summary query", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([group({ status: "LOW_STOCK" })]);
    renderInventory("/inventory?status=LOW_STOCK");
    await screen.findByText("Low Stock Products");
    expect(inventoryService.getGrouped).toHaveBeenCalledTimes(1);
    expect(inventoryService.getGrouped).toHaveBeenCalledWith(undefined, "LOW_STOCK");
    expect(inventoryService.getCategorySummary).not.toHaveBeenCalled();
  });

  it("runs exactly one grouped query for OUT_OF_STOCK and skips the category-summary query", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([
      group({ status: "OUT_OF_STOCK", availableCount: 0, manufacturer: "Zeta", modelVersion: "Z9" }),
    ]);
    renderInventory("/inventory?status=OUT_OF_STOCK");
    await screen.findByText("Out of Stock Products");
    expect(inventoryService.getGrouped).toHaveBeenCalledTimes(1);
    expect(inventoryService.getGrouped).toHaveBeenCalledWith(undefined, "OUT_OF_STOCK");
    expect(inventoryService.getCategorySummary).not.toHaveBeenCalled();
  });

  it("renders only the requested filter's groups (low-stock route shows no OUT OF STOCK badge)", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([group({ status: "LOW_STOCK" })]);
    renderInventory("/inventory?status=LOW_STOCK");
    await screen.findByText("Acme");
    expect(screen.getAllByText("LOW STOCK")).toHaveLength(2);
    expect(screen.queryByText("OUT OF STOCK")).not.toBeInTheDocument();
  });

  it("renders only the requested filter's groups (out-of-stock route shows no LOW STOCK badge)", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([
      group({ status: "OUT_OF_STOCK", availableCount: 0 }),
    ]);
    renderInventory("/inventory?status=OUT_OF_STOCK");
    await screen.findByText("Acme");
    expect(screen.getAllByText("OUT OF STOCK")).toHaveLength(2);
    expect(screen.queryByText("LOW STOCK")).not.toBeInTheDocument();
  });

  it("works on direct mount of a filtered URL (no client-side navigation required)", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([group()]);
    renderInventory("/inventory?status=LOW_STOCK");
    await screen.findByText("Low Stock Products");
    expect(inventoryService.getGrouped).toHaveBeenCalledWith(undefined, "LOW_STOCK");
  });

  it("matches status case-insensitively while using the canonical uppercase value internally", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([group()]);
    renderInventory("/inventory?status=low_stock");
    await screen.findByText("Low Stock Products");
    expect(inventoryService.getGrouped).toHaveBeenCalledWith(undefined, "LOW_STOCK");
  });

  it("clearing the filter navigates to /inventory and restores the normal overview", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([group()]);
    renderInventory("/inventory?status=LOW_STOCK");
    await screen.findByText("Low Stock Products");
    fireEvent.click(screen.getByText("← Clear filter"));
    await screen.findByText("GPS Trackers");
    expect(inventoryService.getCategorySummary).toHaveBeenCalledTimes(1);
  });

  it("shows a filter-specific empty state for LOW_STOCK", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([]);
    renderInventory("/inventory?status=LOW_STOCK");
    await screen.findByText("No low-stock products found.");
  });

  it("shows a filter-specific empty state for OUT_OF_STOCK", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([]);
    renderInventory("/inventory?status=OUT_OF_STOCK");
    await screen.findByText("No out-of-stock products found.");
  });

  it("shows an error state with Retry, and Retry re-issues exactly one more grouped call", async () => {
    vi.mocked(inventoryService.getGrouped).mockRejectedValueOnce(new Error("network error"));
    renderInventory("/inventory?status=LOW_STOCK");
    await screen.findByText("Unable to load low-stock products.");
    vi.mocked(inventoryService.getGrouped).mockResolvedValueOnce([group()]);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("Acme");
    expect(inventoryService.getGrouped).toHaveBeenCalledTimes(2);
  });

  it("falls back to the normal overview state for an unrecognized status and does not call getGrouped", async () => {
    renderInventory("/inventory?status=BOGUS");
    await screen.findByText("That inventory filter isn't recognized.");
    expect(inventoryService.getGrouped).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("View full inventory"));
    await screen.findByText("GPS Trackers");
  });

  it("renders both the stacked mobile markup and the desktop table (no fixed-width-only layout)", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([group()]);
    const { container } = renderInventory("/inventory?status=LOW_STOCK");
    await screen.findByText("Acme");
    expect(container.querySelector(".sm\\:hidden")).not.toBeNull();
    expect(container.querySelector("table")).not.toBeNull();
  });

  it("does not duplicate the grouped request when the same filter re-renders", async () => {
    vi.mocked(inventoryService.getGrouped).mockResolvedValue([group()]);
    renderInventory("/inventory?status=LOW_STOCK");
    await screen.findByText("Low Stock Products");
    await waitFor(() => expect(inventoryService.getGrouped).toHaveBeenCalledTimes(1));
  });
});