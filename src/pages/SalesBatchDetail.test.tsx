import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SalesBatchDetail from "./SalesBatchDetail";
import { salesService } from "../services/salesService";
import type { BatchDetail as BatchDetailType } from "../types/batchDetail";
import type { ImportReport } from "../types/purchaseBatch";

vi.mock("../services/salesService", () => ({
  salesService: {
    getBatchDetail: vi.fn(),
    getImportReports: vi.fn(),
    exportBatchDetail: vi.fn(),
    downloadWarrantyExcel: vi.fn(),
    uploadWarrantyExcel: vi.fn(),
  },
}));

vi.mock("../services/warrantyService", () => ({
  warrantyService: {
    setCustomerWarrantyStartDateForBatch: vi.fn(),
  },
}));

vi.mock("../components/warranty/SalesWarrantyEditorModal", () => ({
  SalesWarrantyEditorModal: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="sales-warranty-editor-modal">
      <button onClick={onClose}>Close</button>
    </div>
  ),
}));

function batch(overrides: Partial<BatchDetailType> = {}): BatchDetailType {
  return {
    batchId: "sb-1",
    batchNumber: "SB-0001",
    sourceFileName: "sale.xlsx",
    uploadedAt: "2026-08-01T00:00:00Z",
    uploadedBy: "admin",
    tradingPartnerName: "Beta Retail",
    totalRecords: 25,
    importedRecords: 25,
    failedRecords: 0,
    invoiceNumber: "SINV-1",
    invoiceStatus: "COMPLETED",
    pendingInvoice: false,
    invoiceDate: "2026-08-01",
    remark: null,
    previousReferences: [],
    uploadedReportsCount: 1,
    lastUploadAt: "2026-08-01T00:00:00Z",
    devices: [],
    quantityProducts: [],
    warrantyCompletion: {
      warrantyType: "CUSTOMER",
      status: "PENDING",
      eligibleCount: 25,
      completedCount: 0,
      pendingCount: 25,
      durationConfiguredCount: 0,
      commonStartDate: null,
      startDatesMixed: false,
    },
    ...overrides,
  } as BatchDetailType;
}

function importReport(overrides: Partial<ImportReport> = {}): ImportReport {
  return {
    id: "r1",
    batchId: "sb-1",
    originalFileName: null,
    importType: "WARRANTY_UPDATE",
    status: "COMPLETED",
    uploadedAt: "2026-08-01T00:00:00Z",
    uploadedBy: "system",
    totalRows: 25,
    successfulRows: 25,
    errorRows: 0,
    hasSourceFile: false,
    hasErrorFile: false,
    invoiceReferenceAtUpload: null,
    currentBatchNumber: "SB-0001",
    currentInvoiceNumber: "SINV-1",
    ...overrides,
  };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/sales/sb-1"]}>
        <Routes>
          <Route path="/sales/:batchId" element={<SalesBatchDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("SalesBatchDetail warranty section", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(salesService.getImportReports).mockResolvedValue([importReport()]);
  });

  it("passes onEditWarrantyOnline to WarrantySummaryBar and opens SalesWarrantyEditorModal on click", async () => {
    vi.mocked(salesService.getBatchDetail).mockResolvedValue(batch());
    renderPage();
    await waitFor(() => expect(screen.getByText("Edit Warranty Online")).toBeInTheDocument());
    expect(screen.queryByTestId("sales-warranty-editor-modal")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Edit Warranty Online"));
    expect(screen.getByTestId("sales-warranty-editor-modal")).toBeInTheDocument();
  });

  it("does not render a separate external Edit Warranty Online link outside the summary header", async () => {
    vi.mocked(salesService.getBatchDetail).mockResolvedValue(batch());
    renderPage();
    await waitFor(() => expect(screen.getAllByText("Edit Warranty Online")).toHaveLength(1));
  });

  it("does not render Warranty Excel upload controls", async () => {
    vi.mocked(salesService.getBatchDetail).mockResolvedValue(batch());
    renderPage();
    await waitFor(() => expect(screen.getByText("Edit Warranty Online")).toBeInTheDocument());
    expect(screen.queryByText(/Download Warranty Excel/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Upload Warranty Excel/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Manage Warranty/)).not.toBeInTheDocument();
    expect(document.querySelectorAll('input[type="file"]').length).toBe(0);
  });

  it("still shows Customer Start Date action", async () => {
    vi.mocked(salesService.getBatchDetail).mockResolvedValue(
      batch({
        warrantyCompletion: {
          warrantyType: "CUSTOMER",
          status: "PENDING",
          eligibleCount: 25,
          completedCount: 0,
          pendingCount: 25,
          durationConfiguredCount: 25,
          commonStartDate: null,
          startDatesMixed: false,
        },
      })
    );
    renderPage();
    await waitFor(() => expect(screen.getByText(/Set Start Date|Edit Start Date/)).toBeInTheDocument());
  });

  it("still shows Warranty Activity with audit entries", async () => {
    vi.mocked(salesService.getBatchDetail).mockResolvedValue(batch());
    renderPage();
    await waitFor(() => expect(screen.getByText("Warranty Activity (1)")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Warranty Activity (1)"));
    expect(screen.getByText(/Audit only/)).toBeInTheDocument();
  });
});