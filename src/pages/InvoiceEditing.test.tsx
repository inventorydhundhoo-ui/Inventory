import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import Purchase from "./Purchase";
import Sales from "./Sales";
import { purchaseService } from "../services/purchaseService";
import { salesService } from "../services/salesService";
import { tradingPartnerService } from "../services/tradingPartnerService";

vi.mock("../components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("../components/layout/TransactionSectionNav", () => ({
  TransactionSectionNav: () => null,
  PURCHASE_SECTION_ITEMS: [],
  SALES_SECTION_ITEMS: [],
}));
vi.mock("../components/warranty/WarrantyStatusBadge", () => ({ WarrantyStatusBadge: () => null }));
vi.mock("../lib/apiError", () => ({ apiErrorMessage: (_error: unknown, fallback: string) => fallback }));
vi.mock("../services/purchaseService", () => ({
  purchaseService: {
    getPage: vi.fn(), lookup: vi.fn(), upload: vi.fn(), updateInvoice: vi.fn(), reupload: vi.fn(),
  },
}));
vi.mock("../services/salesService", () => ({
  salesService: {
    getPage: vi.fn(), lookup: vi.fn(), upload: vi.fn(), updateInvoice: vi.fn(), reupload: vi.fn(),
  },
}));
vi.mock("../services/tradingPartnerService", () => ({
  tradingPartnerService: { getAll: vi.fn() },
}));

const purchaseBatch = {
  id: "mongo-purchase", batchId: "purchase-tech-1", batchNumber: "INV-100",
  invoiceNumber: "INV-100", invoiceDate: "2026-08-01", invoiceStatus: "INVOICE_AVAILABLE",
  pendingInvoice: false, generatedInvoice: false, tradingPartnerId: "partner-1", uploadedBy: "admin",
  sourceFileName: "purchase.xlsx", totalRecords: 1, importedRecords: 1, failedRecords: 0,
  remark: null, previousReferences: [], importReportIds: [], lastUploadAt: "2026-08-01T00:00:00",
  uploadedAt: "2026-08-01T00:00:00", hasErrorFile: false, productKey: null,
};

const salesBatch = {
  id: "mongo-sales", batchId: "sales-tech-1", batchNumber: "SALE-100",
  invoiceNumber: "SALE-100", invoiceDate: "2026-08-02", invoiceStatus: "INVOICE_AVAILABLE",
  pendingInvoice: false, generatedInvoice: false, tradingPartnerId: "partner-1", uploadedBy: "admin",
  sourceFileName: "sales.xlsx", totalRecords: 1, importedRecords: 1, failedRecords: 0,
  remark: null, previousReferences: [], importReportIds: [], lastUploadAt: "2026-08-02T00:00:00",
  uploadedAt: "2026-08-02T00:00:00", hasErrorFile: false,
};

function invoicePage<T>(content: T[]) {
  return { content, page: 0, size: 50, totalElements: content.length, totalPages: 1, first: true, last: true };
}

function renderPage(page: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Purchase and Sales invoice editing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(tradingPartnerService.getAll).mockResolvedValue([]);
    vi.mocked(purchaseService.getPage).mockResolvedValue(invoicePage([purchaseBatch]) as never);
    vi.mocked(salesService.getPage).mockResolvedValue(invoicePage([salesBatch]) as never);
  });

  afterEach(cleanup);

  it("prepopulates Purchase edit state independently and submits one trimmed request", async () => {
    vi.mocked(purchaseService.updateInvoice).mockResolvedValue({
      ...purchaseBatch, invoiceNumber: "INV-200", batchNumber: "INV-200",
    } as never);
    renderPage(<Purchase />);

    const uploadDate = document.querySelector<HTMLInputElement>('input[type="date"]')!;
    fireEvent.change(uploadDate, { target: { value: "2099-12-31" } });
    fireEvent.click(await screen.findByRole("button", { name: "INV-100" }));

    expect(screen.getByLabelText("Purchase invoice number")).toHaveValue("INV-100");
    expect(screen.getByLabelText("Purchase invoice date")).toHaveValue("2026-08-01");
    fireEvent.change(screen.getByLabelText("Purchase invoice number"), { target: { value: "  INV-200  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(purchaseService.updateInvoice)
      .toHaveBeenCalledWith("purchase-tech-1", "INV-200", "2026-08-01"));
    expect(purchaseService.updateInvoice).toHaveBeenCalledTimes(1);
    expect(uploadDate).toHaveValue("2099-12-31");
    await waitFor(() => expect(screen.queryByLabelText("Purchase invoice number")).not.toBeInTheDocument());
    expect(purchaseService.getPage).toHaveBeenCalledTimes(1);
  });

  it("keeps the Purchase editor open and shows a backend failure", async () => {
    vi.mocked(purchaseService.updateInvoice).mockRejectedValue(new Error("collision"));
    renderPage(<Purchase />);
    fireEvent.click(await screen.findByRole("button", { name: "INV-100" }));
    fireEvent.change(screen.getByLabelText("Purchase invoice number"), { target: { value: "TAKEN" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to update invoice");
    expect(screen.getByLabelText("Purchase invoice number")).toHaveValue("TAKEN");
  });

  it("rejects a blank Purchase invoice without making a request", async () => {
    renderPage(<Purchase />);
    fireEvent.click(await screen.findByRole("button", { name: "INV-100" }));
    fireEvent.change(screen.getByLabelText("Purchase invoice number"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Invoice number cannot be empty");
    expect(purchaseService.updateInvoice).not.toHaveBeenCalled();
  });

  it("disables Purchase submit while pending and prevents a second request", async () => {
    let resolveUpdate!: (batch: typeof purchaseBatch) => void;
    vi.mocked(purchaseService.updateInvoice).mockReturnValue(
      new Promise((resolve) => { resolveUpdate = resolve; }) as never,
    );
    renderPage(<Purchase />);
    fireEvent.click(await screen.findByRole("button", { name: "INV-100" }));
    fireEvent.change(screen.getByLabelText("Purchase invoice number"), { target: { value: "INV-200" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    const saving = await screen.findByRole("button", { name: "Saving..." });
    expect(saving).toBeDisabled();
    fireEvent.click(saving);
    expect(purchaseService.updateInvoice).toHaveBeenCalledTimes(1);

    await act(async () => resolveUpdate({ ...purchaseBatch, invoiceNumber: "INV-200", batchNumber: "INV-200" }));
    await waitFor(() => expect(screen.queryByLabelText("Purchase invoice number")).not.toBeInTheDocument());
  });

  it("edits an available Sales invoice with its own date and refreshes without refetching the list", async () => {
    vi.mocked(salesService.updateInvoice).mockResolvedValue({
      ...salesBatch, invoiceNumber: "SALE-200", batchNumber: "SALE-200",
    } as never);
    renderPage(<Sales />);

    fireEvent.click(await screen.findByRole("button", { name: "SALE-100" }));
    expect(screen.getByLabelText("Sales invoice number")).toHaveValue("SALE-100");
    expect(screen.getByLabelText("Sales invoice date")).toHaveValue("2026-08-02");
    fireEvent.change(screen.getByLabelText("Sales invoice number"), { target: { value: " SALE-200 " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(salesService.updateInvoice)
      .toHaveBeenCalledWith("sales-tech-1", "SALE-200", "2026-08-02"));
    expect(salesService.updateInvoice).toHaveBeenCalledTimes(1);
    await screen.findByText(/Invoice updated to SALE-200/);
    expect(salesService.getPage).toHaveBeenCalledTimes(1);
  });
});
