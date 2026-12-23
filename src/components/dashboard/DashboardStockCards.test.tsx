import { QueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { DashboardStockCards } from "./DashboardStockCards";
import type { DashboardOverview } from "../../types/dashboard";

// QueryClient import kept out of the render tree (component takes plain props),
// this file needs no provider — retained here only to mirror sibling test files.
void QueryClient;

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

function renderCards(props: Partial<Parameters<typeof DashboardStockCards>[0]> = {}) {
  return render(
    <MemoryRouter>
      <DashboardStockCards overview={overview()} loading={false} {...props} />
    </MemoryRouter>
  );
}

describe("DashboardStockCards", () => {
  it("renders three cards with serialized and quantity availability shown separately", () => {
    renderCards();
    expect(screen.getByText("527")).toBeInTheDocument();
    expect(screen.getByText("412 serialized · 115 quantity")).toBeInTheDocument();
  });

  it("does not combine low-stock and out-of-stock counts", () => {
    renderCards();
    expect(screen.getByText("Low Stock Products").closest("a")).toHaveTextContent("5");
    expect(screen.getByText("Out of Stock Products").closest("a")).toHaveTextContent("2");
  });

  it("links each card to its canonical inventory status route", () => {
    renderCards();
    expect(screen.getByText("Available Devices").closest("a")).toHaveAttribute("href", "/inventory");
    expect(screen.getByText("Low Stock Products").closest("a")).toHaveAttribute("href", "/inventory?status=LOW_STOCK");
    expect(screen.getByText("Out of Stock Products").closest("a")).toHaveAttribute("href", "/inventory?status=OUT_OF_STOCK");
  });

  it("renders stable skeletons instead of zero values while loading", () => {
    renderCards({ overview: undefined, loading: true });
    expect(screen.queryByText("527")).not.toBeInTheDocument();
    expect(screen.queryByText("Available Devices")).not.toBeInTheDocument();
  });
});