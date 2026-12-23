import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardMovementPanel } from "./DashboardMovementPanel";
import { dashboardService } from "../../services/dashboardService";
import type { DashboardMovementResponse } from "../../types/dashboard";

vi.mock("../../services/dashboardService", () => ({
  dashboardService: { getMovement: vi.fn() },
}));

function movementResponse(overrides: Partial<DashboardMovementResponse> = {}): DashboardMovementResponse {
  return {
    period: "YEAR",
    purchasedTotal: 100,
    soldTotal: 80,
    buckets: [
      { key: "2026-01", label: "Jan", purchased: 10, sold: 8 },
      { key: "2026-02", label: "Feb", purchased: 20, sold: 15 },
    ],
    ...overrides,
  };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <DashboardMovementPanel />
    </QueryClientProvider>
  );
}

describe("DashboardMovementPanel", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requests YEAR exactly once on initial mount", async () => {
    vi.mocked(dashboardService.getMovement).mockResolvedValue(movementResponse());
    renderPanel();
    await waitFor(() => expect(dashboardService.getMovement).toHaveBeenCalledWith("YEAR"));
    expect(dashboardService.getMovement).toHaveBeenCalledTimes(1);
  });

  it("renders all four period controls", async () => {
    vi.mocked(dashboardService.getMovement).mockResolvedValue(movementResponse());
    renderPanel();
    await screen.findByText("100");
    ["Month", "Quarter", "Year", "Overall"].forEach((label) =>
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument()
    );
  });

  it("requests MONTH exactly once when the Month control is selected", async () => {
    vi.mocked(dashboardService.getMovement).mockResolvedValue(movementResponse());
    renderPanel();
    await screen.findByText("100");
    fireEvent.click(screen.getByRole("button", { name: "Month" }));
    await waitFor(() => expect(dashboardService.getMovement).toHaveBeenCalledWith("MONTH"));
    expect(vi.mocked(dashboardService.getMovement).mock.calls.filter(([p]) => p === "MONTH")).toHaveLength(1);
  });

  it("renders purchased and sold totals formatted with grouping", async () => {
    vi.mocked(dashboardService.getMovement).mockResolvedValue(movementResponse({ purchasedTotal: 1462, soldTotal: 1284 }));
    renderPanel();
    expect(await screen.findByText("1,462")).toBeInTheDocument();
    expect(await screen.findByText("1,284")).toBeInTheDocument();
  });

  it("renders bucket bars with no NaN geometry", async () => {
    vi.mocked(dashboardService.getMovement).mockResolvedValue(movementResponse());
    const { container } = renderPanel();
    await screen.findByText("100");
    const rects = container.querySelectorAll("rect");
    expect(rects.length).toBeGreaterThan(0);
    rects.forEach((rect) => {
      expect(rect.getAttribute("height")).not.toMatch(/NaN/);
      expect(rect.getAttribute("y")).not.toMatch(/NaN/);
    });
  });

  it("shows the empty state for empty buckets while still showing totals", async () => {
    vi.mocked(dashboardService.getMovement).mockResolvedValue(
      movementResponse({ buckets: [], purchasedTotal: 0, soldTotal: 0 })
    );
    renderPanel();
    expect(await screen.findByText("No purchase or sales activity for this period.")).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
  });

  it("shows a loading skeleton before the first response resolves", () => {
    vi.mocked(dashboardService.getMovement).mockReturnValue(new Promise(() => {}));
    const { container } = renderPanel();
    expect(container.querySelector(".animate-pulse")).toBeInTheDocument();
  });

  it("shows a compact error state and recovers via Retry", async () => {
    vi.mocked(dashboardService.getMovement).mockRejectedValue(new Error("network"));
    renderPanel();
    const retry = await screen.findByRole("button", { name: "Retry" });
    vi.mocked(dashboardService.getMovement).mockResolvedValue(movementResponse());
    fireEvent.click(retry);
    await screen.findByText("100");
  });

  it("keeps the previous total visible while a new period is still loading", async () => {
    vi.mocked(dashboardService.getMovement).mockResolvedValueOnce(movementResponse({ purchasedTotal: 100 }));
    renderPanel();
    await screen.findByText("100");

    let resolveNext: (value: DashboardMovementResponse) => void = () => {};
    vi.mocked(dashboardService.getMovement).mockReturnValueOnce(new Promise((resolve) => { resolveNext = resolve; }));
    fireEvent.click(screen.getByRole("button", { name: "Month" }));

    expect(screen.getByText("100")).toBeInTheDocument();
    resolveNext(movementResponse({ period: "MONTH", purchasedTotal: 50 }));
    await screen.findByText("50");
  });

  it("marks the selected period with aria-pressed", async () => {
    vi.mocked(dashboardService.getMovement).mockResolvedValue(movementResponse());
    renderPanel();
    await screen.findByText("100");
    expect(screen.getByRole("button", { name: "Year" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Month" })).toHaveAttribute("aria-pressed", "false");
  });
});