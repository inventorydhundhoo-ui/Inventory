import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { reportService } from "../services/reportService";
import Reports from "./Reports";

vi.mock("../components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("../components/reports/InventoryReportTab", () => ({ InventoryReportTab: () => null }));
vi.mock("../components/warranty/WarrantyMonitorTab", () => ({ WarrantyMonitorTab: () => null }));
vi.mock("../services/reportService", () => ({
  reportService: { getReportPage: vi.fn(), exportReport: vi.fn() },
}));

it("requests the next report page, exports the full report, and resets the page when changing tabs", async () => {
  vi.mocked(reportService.getReportPage).mockImplementation(async (tab, page) => ({
    content: [{
      currentBatchNumber: `${tab}-reference-${page}`, currentInvoiceNumber: null, saleDate: "2026-11-01",
      tradingPartnerName: "Partner", totalRecords: 1, importedRecords: 1, failedRecords: 0,
    }],
    page, size: 20, totalElements: 21, totalPages: 2, first: page === 0, last: page === 1,
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><Reports /></MemoryRouter></QueryClientProvider>);

  expect(await screen.findByText("purchase-reference-0")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("purchase-reference-1")).toBeInTheDocument();
  expect(reportService.getReportPage).toHaveBeenLastCalledWith("purchase", 1, expect.any(AbortSignal));
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
  fireEvent.click(screen.getByRole("button", { name: "Sales" }));
  expect(await screen.findByText("sales-reference-0")).toBeInTheDocument();
  expect(vi.mocked(reportService.exportReport).mock.calls[0][0]).toBe("purchase");
  expect(reportService.getReportPage).toHaveBeenLastCalledWith("sales", 0, expect.any(AbortSignal));
});
