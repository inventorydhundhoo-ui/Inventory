import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BatchDetail from "./BatchDetail";
import { purchaseService } from "../services/purchaseService";
import type { BatchDetail as BatchDetailType } from "../types/batchDetail";
import type { ImportReport } from "../types/purchaseBatch";

vi.mock("../services/purchaseService", () => ({
  purchaseService: {
    getBatchDetail: vi.fn(),
    getBatchDevices: vi.fn(),
    getImportReports: vi.fn(),
    exportBatchDetail: vi.fn(),
    downloadWarrantyExcel: vi.fn(),
    uploadWarrantyExcel: vi.fn(),
  },
}));

vi.mock("../services/warrantyService", () => ({
  warrantyService: {
    setSupplierWarrantyStartDateForBatch: vi.fn(),
  },
}));

vi.mock("../components/warranty/PurchaseWarrantyEditorModal", () => ({
  PurchaseWarrantyEditorModal: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="purchase-warranty-editor-modal">
      <button onClick={onClose}>Close</button>
    </div>
  ),
}));

function batch(overrides: Partial<BatchDetailType> = {}): BatchDetailType {
  return {
    batchId: "pb-1",
    batchNumber: "PB-0001",
    sourceFileName: "invoice.xlsx",
    uploadedAt: "2026-08-01T00:00:00Z",
    uploadedBy: "admin",
    tradingPartnerName: "Acme Supplies",
    totalRecords: 25,
    importedRecords: 25,
    failedRecords: 0,
    invoiceNumber: "INV-1",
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
      warrantyType: "SUPPLIER",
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
    batchId: "pb-1",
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
    currentBatchNumber: "PB-0001",
    currentInvoiceNumber: "INV-1",
    ...overrides,
  };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/purchase/pb-1"]}>
        <Link to="/purchase/pb-2">Open another invoice</Link>
        <Routes>
          <Route path="/purchase/:batchId" element={<BatchDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("BatchDetail warranty section", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(purchaseService.getImportReports).mockResolvedValue([importReport()]);
  });

  it("does not carry selected devices into another purchase invoice", async () => {
    vi.mocked(purchaseService.getBatchDetail).mockImplementation(async (id) => batch({
      batchId: id,
      batchNumber: id,
      devices: [{
        id: `device-${id}`, imeiOrSerialNumber: `Serial ${id}`, status: "AVAILABLE",
      } as BatchDetailType["devices"][number]],
    }));
    renderPage();
    expect(await screen.findByText("Serial pb-1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all eligible devices" }));
    expect(screen.getByRole("button", { name: "Delete Selected Products" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Open another invoice" }));
    expect(await screen.findByText("Serial pb-2")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Selected Products" })).not.toBeInTheDocument();
  });

  it("shows an upload-history error and retries without saying the history is empty", async () => {
    vi.mocked(purchaseService.getBatchDetail).mockResolvedValue(batch());
    vi.mocked(purchaseService.getImportReports).mockRejectedValueOnce(new Error("network error")).mockResolvedValueOnce([
      importReport({ importType: "ORIGINAL_IMPORT", originalFileName: "invoice.xlsx" }),
    ]);
    renderPage();
    const uploadsToggle = await screen.findByRole("button", { name: "Purchase Uploads" });
    fireEvent.click(uploadsToggle);
    const uploads = within(document.getElementById(uploadsToggle.getAttribute("aria-controls")!)!);
    expect(await uploads.findByText("Unable to load upload history.")).toBeInTheDocument();
    expect(uploads.queryByText("No uploads yet.")).not.toBeInTheDocument();
    fireEvent.click(uploads.getByRole("button", { name: "Retry" }));
    expect(await uploads.findByText("invoice.xlsx")).toBeInTheDocument();
  });

  it("reports a failed invoice export and allows a retry", async () => {
    vi.mocked(purchaseService.getBatchDetail).mockResolvedValue(batch());
    vi.mocked(purchaseService.exportBatchDetail).mockRejectedValueOnce(new Error("export failed"));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Export Excel" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to export this invoice");
    expect(screen.getByRole("button", { name: "Export Excel" })).toBeEnabled();
  });

  it("shows the first device page while loading the rest and delays Select all", async () => {
    vi.mocked(purchaseService.getBatchDetail).mockResolvedValue(batch({ deviceCount: 101 }));
    type Device = BatchDetailType["devices"][number];
    const device = (index: number) => ({
      id: String(index), imeiOrSerialNumber: `IMEI-${index}`, status: "AVAILABLE",
    } as Device);
    type DevicePage = Awaited<ReturnType<typeof purchaseService.getBatchDevices>>;
    let finishLastPage!: (page: DevicePage) => void;
    const lastPage = new Promise<DevicePage>(resolve => { finishLastPage = resolve; });
    vi.mocked(purchaseService.getBatchDevices)
      .mockResolvedValueOnce({ devices: Array.from({ length: 100 }, (_, index) => device(index + 1)), nextCursor: "s:100" })
      .mockReturnValueOnce(lastPage);

    renderPage();
    expect(await screen.findByText("IMEI-1")).toBeInTheDocument();
    expect(screen.getByText("100 of 101 devices loaded.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select all eligible devices" })).toBeDisabled();

    finishLastPage({ devices: [device(101)], nextCursor: null });
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Select all eligible devices" })).toBeEnabled());
    expect(screen.queryByText("IMEI-101")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("IMEI-101")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select all eligible devices" })).toBeEnabled();
  });

  it("requests the next large-batch page on demand and keeps selections across pages", async () => {
    vi.mocked(purchaseService.getBatchDetail).mockResolvedValue(batch({ deviceCount: 100_000, devices: [] }));
    const devices = (start: number) => Array.from({ length: 100 }, (_, offset) => ({
      id: String(start + offset), imeiOrSerialNumber: `DEVICE-${start + offset}`, status: "AVAILABLE",
    } as BatchDetailType["devices"][number]));
    const fetch = vi.mocked(purchaseService.getBatchDevices);
    fetch.mockClear();
    fetch.mockResolvedValueOnce({ devices: devices(1), nextCursor: "s:100" })
      .mockResolvedValueOnce({ devices: devices(101), nextCursor: "s:200" });

    renderPage();
    expect(await screen.findByText("DEVICE-1")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
    const row = screen.getByText("DEVICE-1").closest("tr")!;
    fireEvent.click(within(row).getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("DEVICE-101")).toBeInTheDocument();
    expect(fetch).toHaveBeenLastCalledWith(expect.any(String), "s:100", expect.any(AbortSignal));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("DEVICE-1")).not.toBeInTheDocument();
    expect(screen.getByText("1 deletable products selected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    const previousRow = (await screen.findByText("DEVICE-1")).closest("tr")!;
    expect(within(previousRow).getByRole("checkbox")).toBeChecked();

    fetch.mockResolvedValueOnce({ devices: devices(201).slice(0, 1), nextCursor: null });
    fireEvent.click(screen.getByRole("button", { name: "Load all devices for selection" }));
    const selectAll = screen.getByRole("checkbox", { name: "Select all eligible devices" });
    await waitFor(() => expect(selectAll).toBeEnabled());
    fireEvent.click(selectAll);
    expect(screen.getByText("201 deletable products selected")).toBeInTheDocument();
  });

  it("passes onEditWarrantyOnline to WarrantySummaryBar and opens PurchaseWarrantyEditorModal on click", async () => {
    vi.mocked(purchaseService.getBatchDetail).mockResolvedValue(batch());
    renderPage();
    await waitFor(() => expect(screen.getByText("Edit Warranty Online")).toBeInTheDocument());
    expect(screen.queryByTestId("purchase-warranty-editor-modal")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Edit Warranty Online"));
    expect(screen.getByTestId("purchase-warranty-editor-modal")).toBeInTheDocument();
  });

  it("does not render a separate external Edit Warranty Online link outside the summary header", async () => {
    vi.mocked(purchaseService.getBatchDetail).mockResolvedValue(batch());
    renderPage();
    await waitFor(() => expect(screen.getAllByText("Edit Warranty Online")).toHaveLength(1));
  });

  it("does not render Warranty Excel upload controls", async () => {
    vi.mocked(purchaseService.getBatchDetail).mockResolvedValue(batch());
    renderPage();
    await waitFor(() => expect(screen.getByText("Edit Warranty Online")).toBeInTheDocument());
    expect(screen.queryByText(/Download Warranty Excel/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Upload Warranty Excel/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Manage Warranty/)).not.toBeInTheDocument();
    expect(document.querySelectorAll('input[type="file"]').length).toBe(0);
  });

  it("still shows Supplier Start Date action", async () => {
    vi.mocked(purchaseService.getBatchDetail).mockResolvedValue(
      batch({
        warrantyCompletion: {
          warrantyType: "SUPPLIER",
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
    vi.mocked(purchaseService.getBatchDetail).mockResolvedValue(batch());
    renderPage();
    await waitFor(() => expect(screen.getByText("Warranty Activity (1)")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Warranty Activity (1)"));
    expect(screen.getByText(/Audit only/)).toBeInTheDocument();
  });
});
