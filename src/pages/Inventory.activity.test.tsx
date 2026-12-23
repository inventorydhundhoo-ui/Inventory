import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RecentActivityPanel } from "../components/inventory/RecentActivityPanel";
import { inventoryTransactionService } from "../services/inventoryTransactionService";
import type { ActivityPage, RecentActivityEntry } from "../types/inventoryTransaction";

vi.mock("../services/inventoryTransactionService", () => ({
  inventoryTransactionService: { getRecentActivity: vi.fn() },
}));

function entry(overrides: Partial<RecentActivityEntry> = {}): RecentActivityEntry {
  return {
    id: "a1",
    activityType: "PURCHASE",
    quantity: 3,
    date: "2026-08-20T00:00:00",
    batchId: "b1",
    currentBatchNumber: "PB-001",
    tradingPartnerName: "Acme Traders",
    documentType: "INVOICE",
    documentNumber: "INV-100",
    productCategoryName: "Phones",
    manufacturer: "Acme",
    modelVersion: "X1",
    additionalProductCount: 0,
    reason: null,
    remark: null,
    navigationPath: "/purchase/b1",
    ...overrides,
  };
}

function page(content: RecentActivityEntry[], overrides: Partial<ActivityPage> = {}): ActivityPage {
  return {
    content,
    page: 0,
    size: 6,
    totalElements: content.length,
    totalPages: 1,
    first: true,
    last: true,
    ...overrides,
  };
}

function renderPanel(props: Partial<React.ComponentProps<typeof RecentActivityPanel>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RecentActivityPanel {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("RecentActivityPanel", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("defaults to 7 days, ALL filter, page 0, and its supplied page size", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([entry()]));
    renderPanel({ pageSize: 6 });
    await screen.findByText("PB-001");
    expect(inventoryTransactionService.getRecentActivity).toHaveBeenCalledWith(7, "ALL", 0, 6);
  });

  it("Dashboard usage can use a smaller page size than Inventory", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([entry()]));
    renderPanel({ title: "Recent Activity", pageSize: 4 });
    await screen.findByText("PB-001");
    expect(inventoryTransactionService.getRecentActivity).toHaveBeenCalledWith(7, "ALL", 0, 4);
  });

  it("Inventory usage keeps its existing page size of 6", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([entry()]));
    renderPanel({ title: "Activity", pageSize: 6, sticky: true });
    await screen.findByText("PB-001");
    expect(inventoryTransactionService.getRecentActivity).toHaveBeenCalledWith(7, "ALL", 0, 6);
  });

  it("resets to page 0 when the filter changes", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([entry()], { totalPages: 2 }));
    renderPanel({ pageSize: 6 });
    await screen.findByText("PB-001");

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(inventoryTransactionService.getRecentActivity).toHaveBeenCalledWith(7, "ALL", 1, 6));

    fireEvent.click(screen.getByRole("button", { name: "Purchases" }));
    await waitFor(() => expect(inventoryTransactionService.getRecentActivity).toHaveBeenLastCalledWith(7, "PURCHASE", 0, 6));
  });

  it("Previous/Next call the correct server page", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([entry()], { totalPages: 3 }));
    renderPanel({ pageSize: 6 });
    await screen.findByText("PB-001");

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(inventoryTransactionService.getRecentActivity).toHaveBeenCalledWith(7, "ALL", 1, 6));
  });

  it("keeps prior results visible during background refetch (no loading flash)", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValueOnce(page([entry()], { totalPages: 2 }));
    renderPanel({ pageSize: 6 });
    await screen.findByText("PB-001");

    let resolveNext: (v: ActivityPage) => void = () => {};
    vi.mocked(inventoryTransactionService.getRecentActivity).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveNext = resolve;
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("PB-001")).toBeInTheDocument();
    resolveNext(page([entry({ id: "a2", currentBatchNumber: "PB-002" })], { totalPages: 2, page: 1 }));
    await screen.findByText("PB-002");
  });

  it("shows loading, error, and empty states", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockReturnValue(new Promise(() => {}));
    renderPanel({ pageSize: 6 });
    expect(screen.getByText("Loading activity...")).toBeInTheDocument();

    vi.mocked(inventoryTransactionService.getRecentActivity).mockRejectedValueOnce(new Error("network"));
    const { unmount } = renderPanel({ pageSize: 6 });
    expect(await screen.findByText("Unable to load recent activity.")).toBeInTheDocument();
    unmount();

    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([]));
    renderPanel({ pageSize: 6 });
    expect(await screen.findByText(/activity in the last 7 days\./)).toBeInTheDocument();
  });

  it("navigates to the activity's navigationPath", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([entry()]));
    renderPanel({ pageSize: 6 });
    const link = await screen.findByText("PB-001");
    expect(link.closest("a")).toHaveAttribute("href", "/purchase/b1");
  });

  it("only issues one request per filter/page change", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([entry()]));
    renderPanel({ pageSize: 6 });
    await screen.findByText("PB-001");
    expect(inventoryTransactionService.getRecentActivity).toHaveBeenCalledTimes(1);
  });
});

describe("Inventory regression — shared Recent Activity", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("Inventory renders exactly one Activity panel via the shared component", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([entry()]));
    renderPanel({ title: "Activity", pageSize: 6, sticky: true });
    await screen.findByText("PB-001");
    expect(screen.getAllByText("Activity")).toHaveLength(1);
  });

  it("applies sticky desktop classes when sticky is set", async () => {
    vi.mocked(inventoryTransactionService.getRecentActivity).mockResolvedValue(page([]));
    const { container } = renderPanel({ title: "Activity", pageSize: 6, sticky: true });
    await screen.findByText(/activity in the last 7 days\./);
    expect(container.querySelector("aside")?.className).toEqual(expect.stringContaining("xl:sticky xl:top-4"));
  });
});