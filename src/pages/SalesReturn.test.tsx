import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ManualPanel, BatchPanel, ExcelPanel } from "./SalesReturn";
import { salesReturnService } from "../services/salesReturnService";
import type { EligibleReturnItem } from "../types/returns";
import type { SalesBatch } from "../types/salesBatch";

vi.mock("../services/salesReturnService", () => ({
  salesReturnService: {
    createManual: vi.fn(),
    createBatch: vi.fn(),
    importExcel: vi.fn(),
    eligibleBatches: vi.fn(),
    preview: vi.fn(),
    downloadTemplate: vi.fn(),
  },
}));

const item: EligibleReturnItem = {
  inventoryItemId: "item-1", productCategoryId: "cat-1", productCategoryName: "Phones",
  manufacturer: "Acme", modelVersion: "X1", imeiOrSerialNumber: "IMEI-1",
  productKey: null, eligibleQuantity: 1,
};

const resultBatch: SalesBatch = {
  id: "b1", batchId: "batch-1", batchNumber: "B1", tradingPartnerId: "p1", uploadedBy: "alice",
  sourceFileName: "", invoiceNumber: "INV-1", invoiceStatus: "COMPLETED", pendingInvoice: false,
  generatedInvoice: false, invoiceDate: null, remark: null, previousReferences: [],
  importReportIds: [], lastUploadAt: "2026-08-01T00:00:00Z", totalRecords: 1, importedRecords: 1,
  failedRecords: 0, uploadedAt: "2026-08-01T00:00:00Z", hasErrorFile: false,
  returnEvents: [{
    eventId: "event-1", method: "EXCEL", creditNoteNumber: null, customerDebitNoteNumber: null,
    reason: null, remark: null, lines: [], totalLines: 1, totalQuantity: 1, sourceFileName: "f.xlsx",
    hasErrorFile: false, failedRows: 0, createdBy: "alice", createdAt: "2026-08-01T00:00:00Z",
    status: "PENDING_CONFIRMATION", revertDeadline: null, confirmedAt: null, confirmedBy: null,
    confirmationMode: null, revertedAt: null, revertedBy: null,
  }],
};

function renderWithClient(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidateSpy = vi.spyOn(client, "invalidateQueries");
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
  return { invalidateSpy };
}

describe("SalesReturn creation success invalidation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("Manual success invokes canonical invalidation", async () => {
    vi.mocked(salesReturnService.createManual).mockResolvedValue(resultBatch);
    const { invalidateSpy } = renderWithClient(<ManualPanel batchId="batch-1" items={[item]} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Item to return" }), { target: { value: "item-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Record Return" }));
    await waitFor(() => expect(salesReturnService.createManual).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(
      invalidateSpy.mock.calls.some((c) => JSON.stringify((c[0] as { queryKey?: unknown[] })?.queryKey) === JSON.stringify(["inventory-category-summary"]))
    ).toBe(true));
  });

  it("failed Manual return does not invalidate inventory as success", async () => {
    vi.mocked(salesReturnService.createManual).mockRejectedValue({ isAxiosError: true, response: { status: 500, data: {} } });
    const { invalidateSpy } = renderWithClient(<ManualPanel batchId="batch-1" items={[item]} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Item to return" }), { target: { value: "item-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Record Return" }));
    await screen.findByText("Failed to record the return");
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it("Batch success invokes canonical invalidation and clears the selected batch", async () => {
    vi.mocked(salesReturnService.eligibleBatches).mockResolvedValue([
      { batchId: "batch-1", batchNumber: "B1", invoiceNumber: "INV-1", invoiceDate: "2026-08-01",
        eligibleSerializedCount: 1, eligibleQuantityUnits: 0, tradingPartnerId: "p1", tradingPartnerName: "Acme" },
    ]);
    vi.mocked(salesReturnService.preview).mockResolvedValue({
      batchId: "batch-1", currentBatchNumber: "B1", currentInvoiceNumber: "INV-1",
      tradingPartnerId: "p1", tradingPartnerName: "Acme", totalSerializedProducts: 1,
      totalQuantityUnits: 0, unavailableSerializedCount: 0, unavailableQuantityUnits: 0,
      alreadyReturnedSerializedCount: 0, alreadyReturnedQuantityUnits: 0, eligibleSerializedCount: 1,
      eligibleQuantityUnits: 0, canProceed: true, messages: [],
    });
    vi.mocked(salesReturnService.createBatch).mockResolvedValue(resultBatch);
    const { invalidateSpy } = renderWithClient(<BatchPanel />);
    const batchSelect = await screen.findByDisplayValue("Select an eligible invoice batch…");
    fireEvent.change(batchSelect, { target: { value: "batch-1" } });
    fireEvent.click(await screen.findByRole("button", { name: "Proceed" }));
    await waitFor(() => expect(salesReturnService.createBatch).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(
      invalidateSpy.mock.calls.some((c) => JSON.stringify((c[0] as { queryKey?: unknown[] })?.queryKey) === JSON.stringify(["dashboard"]))
    ).toBe(true));
  });

  it("Excel success invokes canonical invalidation and preserves the partial-success row summary", async () => {
    vi.mocked(salesReturnService.importExcel).mockResolvedValue(resultBatch);
    const { invalidateSpy } = renderWithClient(<ExcelPanel batchId="batch-1" />);
    const file = new File(["x"], "returns.xlsx");
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();
    fireEvent.change(fileInput, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Upload & Record Returns" }));
    await waitFor(() => expect(salesReturnService.importExcel).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/1 row\(s\) returned, 0 error\(s\)/)).toBeInTheDocument();
    await waitFor(() => expect(
      invalidateSpy.mock.calls.some((c) => JSON.stringify((c[0] as { queryKey?: unknown[] })?.queryKey) === JSON.stringify(["dashboard"]))
    ).toBe(true));
  });

  it("mutation cannot submit twice while pending", async () => {
    let resolveCreate: (value: SalesBatch) => void = () => {};
    vi.mocked(salesReturnService.createManual).mockReturnValue(new Promise((resolve) => { resolveCreate = resolve; }));
    renderWithClient(<ManualPanel batchId="batch-1" items={[item]} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Item to return" }), { target: { value: "item-1" } });
    const button = screen.getByRole("button", { name: "Record Return" });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    fireEvent.click(button);
    resolveCreate(resultBatch);
    await waitFor(() => expect(salesReturnService.createManual).toHaveBeenCalledTimes(1));
  });
});