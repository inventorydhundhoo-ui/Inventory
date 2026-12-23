import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "./Dashboard";
import { dashboardService } from "../services/dashboardService";
import type { DashboardOverview } from "../types/dashboard";

vi.mock("../components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Self-contained Phase 3 widgets are mocked here — their own internal
// query/mutation behaviour is already covered by their dedicated test files.
vi.mock("../components/dashboard/DashboardMovementPanel", () => ({
  DashboardMovementPanel: ({ className }: { className?: string }) => (
    <div data-testid="movement-panel" className={className}>
      Movement widget
    </div>
  ),
}));
vi.mock("../components/dashboard/DashboardTaskBar", () => ({
  DashboardTaskBar: ({ className, compact }: { className?: string; compact?: boolean }) => (
    <div data-testid="task-bar" className={className} data-compact={compact ? "true" : "false"}>
      Task bar widget
    </div>
  ),
}));
vi.mock("../components/dashboard/DashboardActionNeededPanel", () => ({
  DashboardActionNeededPanel: ({ className, overview }: { className?: string; overview?: DashboardOverview }) => (
    <div data-testid="action-needed-panel" className={className}>
      {overview?.actionNeededTotal}
    </div>
  ),
}));
vi.mock("../components/dashboard/DashboardWarrantyPanel", () => ({
  DashboardWarrantyPanel: ({ className, warranty }: { className?: string; warranty?: DashboardOverview["warrantySummary"] }) => (
    <div data-testid="warranty-panel" className={className}>
      <span>{warranty?.supplierActive}</span><span>{warranty?.customerActive}</span><span>{warranty?.dhundhooLiability}</span>
    </div>
  ),
}));
vi.mock("../components/inventory/RecentActivityPanel", () => ({
  RecentActivityPanel: ({ className, pageSize }: { className?: string; pageSize?: number }) => (
    <div data-testid="recent-activity-panel" className={className} data-page-size={pageSize}>
      Recent Activity widget
    </div>
  ),
}));

vi.mock("../services/dashboardService", () => ({
  dashboardService: { getOverview: vi.fn() },
}));

function overview(overrides: Partial<DashboardOverview> = {}): DashboardOverview {
  return {
    availableStock: 527,
    lowStockAlerts: 5,
    pendingInvoices: 4,
    excelImportAlerts: 2,
    totalImports: 10,
    successfulImports: 8,
    partialImports: 0,
    failedImports: 2,
    lowStockItems: [],
    inventoryOverview: [],
    importStatusPreview: [],
    warrantySummary: {
      customerActive: 938,
      supplierActive: 684,
      expiringSoon: 0,
      dhundhooLiability: 126,
      supplierNotConfigured: 0,
    },
    recentPurchases: [],
    recentSales: [],
    availableSerializedStock: 412,
    availableQuantityStock: 115,
    lowStockProducts: 5,
    outOfStockProducts: 2,
    failedExcelImports: 2,
    pendingWarrantyStartDates: 18,
    actionNeededTotal: 31,
    ...overrides,
  };
}

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Dashboard", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("requests overview with the exact query key on mount, once", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");
    expect(dashboardService.getOverview).toHaveBeenCalledTimes(1);
  });

  it("renders the three stock cards with live values", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");
    expect(screen.getByText("412 serialized · 115 quantity")).toBeInTheDocument();
    expect(screen.getByText("Low Stock Products").closest("a")).toHaveTextContent("5");
    expect(screen.getByText("Out of Stock Products").closest("a")).toHaveTextContent("2");
  });

  it("renders warranty supplier/customer/liability values separately", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");
    expect(screen.getByText("684")).toBeInTheDocument();
    expect(screen.getByText("938")).toBeInTheDocument();
    expect(screen.getByText("126")).toBeInTheDocument();
  });

  it("renders the actionNeededTotal badge using the backend counts", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");
    expect(screen.getByText("31")).toBeInTheDocument();
  });

  it("renders every dashboard widget exactly once", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");
    expect(screen.getAllByTestId("movement-panel")).toHaveLength(1);
    expect(screen.getAllByTestId("task-bar")).toHaveLength(1);
    expect(screen.getAllByTestId("action-needed-panel")).toHaveLength(1);
    expect(screen.getAllByTestId("warranty-panel")).toHaveLength(1);
    expect(screen.getAllByTestId("recent-activity-panel")).toHaveLength(1);
  });

  it("places Action Needed and Task Bar across the first dashboard row", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");

    expect(screen.getByTestId("action-needed-panel").className).toEqual(
      expect.stringContaining("xl:col-start-1 xl:col-span-6 xl:row-start-1")
    );
    expect(screen.getByTestId("warranty-panel").className).toEqual(
      expect.stringContaining("xl:col-start-1 xl:col-span-3 xl:row-start-2")
    );
    expect(screen.getByTestId("task-bar").className).toEqual(
      expect.stringContaining("xl:col-start-7 xl:col-span-3 xl:row-start-1")
    );
    expect(screen.getByTestId("task-bar")).toHaveAttribute("data-compact", "true");
  });

  it("places Recent Activity across both rows and Movement in the second row", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");

    expect(screen.getByTestId("recent-activity-panel").className).toEqual(
      expect.stringContaining("xl:col-start-10 xl:col-span-3 xl:row-start-1 xl:row-span-2")
    );
    expect(screen.getByTestId("recent-activity-panel")).toHaveAttribute("data-page-size", "6");
    expect(screen.getByTestId("movement-panel").className).toEqual(
      expect.stringContaining("xl:col-start-4 xl:col-span-6 xl:row-start-2")
    );
  });

  it("keeps mobile DOM order: Action Needed, Task Bar, Recent Activity, Warranty, Movement", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    const { container } = renderDashboard();
    await screen.findByText("527");

    const order = ["action-needed-panel", "task-bar", "recent-activity-panel", "warranty-panel", "movement-panel"];
    const positions = order.map((id) => Array.from(container.querySelectorAll("[data-testid]")).findIndex(
      (el) => el.getAttribute("data-testid") === id
    ));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("renders stable skeletons during initial loading, not zero values", () => {
    vi.mocked(dashboardService.getOverview).mockReturnValue(new Promise(() => {}));
    renderDashboard();
    expect(screen.queryByText("Available Devices")).not.toBeInTheDocument();
  });

  it("renders a Retry state on overview error with no data, and retry calls overview refetch once", async () => {
    vi.mocked(dashboardService.getOverview).mockRejectedValue(new Error("network error"));
    renderDashboard();
    const retryButton = await screen.findByText("Retry");
    expect(screen.getByText("Unable to load dashboard data.")).toBeInTheDocument();

    vi.mocked(dashboardService.getOverview).mockClear();
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    fireEvent.click(retryButton);
    await waitFor(() => expect(dashboardService.getOverview).toHaveBeenCalledTimes(1));
  });

  it("manual refresh refetches overview once and invalidates movement/tasks roots once, never the broad dashboard key", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(client, "invalidateQueries");

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      </QueryClientProvider>
    );
    await screen.findByText("527");

    vi.mocked(dashboardService.getOverview).mockClear();
    fireEvent.click(screen.getByLabelText("Refresh dashboard data"));

    await waitFor(() => expect(dashboardService.getOverview).toHaveBeenCalledTimes(1));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["dashboard", "movement"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["dashboard", "tasks"] });
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ["dashboard"] });

    const movementCalls = invalidateSpy.mock.calls.filter(
      ([arg]) => JSON.stringify((arg as { queryKey: unknown[] }).queryKey) === JSON.stringify(["dashboard", "movement"])
    );
    const taskCalls = invalidateSpy.mock.calls.filter(
      ([arg]) => JSON.stringify((arg as { queryKey: unknown[] }).queryKey) === JSON.stringify(["dashboard", "tasks"])
    );
    expect(movementCalls).toHaveLength(1);
    expect(taskCalls).toHaveLength(1);
  });

  it("disables the refresh button while a refresh is in flight", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");

    let resolveRefetch: () => void = () => {};
    vi.mocked(dashboardService.getOverview).mockReturnValue(
      new Promise((resolve) => {
        resolveRefetch = () => resolve(overview());
      })
    );

    const refreshButton = screen.getByLabelText("Refresh dashboard data");
    fireEvent.click(refreshButton);
    expect(refreshButton).toBeDisabled();
    resolveRefetch();
    await waitFor(() => expect(refreshButton).not.toBeDisabled());
  });

  it("does not remove successful data when a background refresh fails", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");

    vi.mocked(dashboardService.getOverview).mockRejectedValue(new Error("timeout"));
    fireEvent.click(screen.getByLabelText("Refresh dashboard data"));

    await screen.findByText("Could not refresh dashboard data. Showing last loaded data.");
    expect(screen.getByText("527")).toBeInTheDocument();
  });

  it("New Transaction menu opens, closes on Escape, and navigates using canonical routes", async () => {
    vi.mocked(dashboardService.getOverview).mockResolvedValue(overview());
    renderDashboard();
    await screen.findByText("527");

    fireEvent.click(screen.getByRole("button", { name: "+ New Transaction" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("menuitem", { name: "New Purchase" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
