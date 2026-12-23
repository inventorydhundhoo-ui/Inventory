import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { DashboardActionNeededPanel } from "./DashboardActionNeededPanel";
import type { DashboardOverview } from "../../types/dashboard";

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

function renderPanel(props: Partial<Parameters<typeof DashboardActionNeededPanel>[0]> = {}) {
  return render(
    <MemoryRouter>
      <DashboardActionNeededPanel overview={overview()} loading={false} {...props} />
    </MemoryRouter>
  );
}

describe("DashboardActionNeededPanel", () => {
  it("renders the actionNeededTotal badge", () => {
    renderPanel();
    expect(screen.getByText("31")).toBeInTheDocument();
  });

  it("uses all five backend counts as separate rows", () => {
    renderPanel();
    expect(screen.getByText("2 Failed Excel imports")).toBeInTheDocument();
    expect(screen.getByText("18 Pending warranty start dates")).toBeInTheDocument();
    expect(screen.getByText("4 Pending invoices")).toBeInTheDocument();
    expect(screen.getByText("5 Low-stock products")).toBeInTheDocument();
    expect(screen.getByText("2 Out-of-stock products")).toBeInTheDocument();
  });

  it("exposes both Purchase and Sales navigation for combined failed imports", () => {
    renderPanel();
    const row = screen.getByText("2 Failed Excel imports").closest("div.flex");
    expect(row).not.toBeNull();
    expect(screen.getAllByRole("link", { name: "Purchase" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Sales" }).length).toBeGreaterThan(0);
  });

  it("exposes both Purchase and Sales navigation for combined pending invoices", () => {
    renderPanel();
    // Two rows (failed imports, pending invoices) each expose Purchase + Sales.
    expect(screen.getAllByRole("link", { name: "Purchase" })).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: "Sales" })).toHaveLength(2);
  });

  it("shows the all-clear state and hides individual rows when actionNeededTotal is 0", () => {
    renderPanel({ overview: overview({ actionNeededTotal: 0 }) });
    expect(screen.getByText("All caught up")).toBeInTheDocument();
    expect(screen.queryByText(/Failed Excel imports/)).not.toBeInTheDocument();
  });

  it("keeps the panel visible even with zero actions needed", () => {
    renderPanel({ overview: overview({ actionNeededTotal: 0 }) });
    expect(screen.getByText("Action Needed")).toBeInTheDocument();
  });

  it("renders stable skeleton rows while loading", () => {
    renderPanel({ overview: undefined, loading: true });
    expect(screen.queryByText("Action Needed")).toBeInTheDocument();
    expect(screen.queryByText(/Failed Excel imports/)).not.toBeInTheDocument();
    expect(screen.queryByText("All caught up")).not.toBeInTheDocument();
  });

    it("does not truncate the row label text (wraps instead, for 320px readability)", () => {
    renderPanel();
    const label = screen.getByText("2 Failed Excel imports");
    expect(label.className).not.toMatch(/\btruncate\b/);
    expect(label.className).toMatch(/\bbreak-words\b/);
  });
});