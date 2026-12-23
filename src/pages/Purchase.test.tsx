import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import Purchase from "./Purchase";
import { purchaseService } from "../services/purchaseService";
import { tradingPartnerService } from "../services/tradingPartnerService";

const badgeSpy = vi.fn();
vi.mock("../components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("../components/layout/TransactionSectionNav", () => ({
  TransactionSectionNav: () => null,
  PURCHASE_SECTION_ITEMS: [],
}));
vi.mock("../components/warranty/WarrantyStatusBadge", () => ({
  WarrantyStatusBadge: (props: unknown) => {
    badgeSpy(props);
    return null;
  },
}));
vi.mock("../lib/apiError", () => ({ apiErrorMessage: (_error: unknown, fallback: string) => fallback }));
vi.mock("../services/purchaseService", () => ({
  purchaseService: {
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
  sourceFileName: "purchase.xlsx", totalRecords: 25, importedRecords: 25, failedRecords: 0,
  remark: null, previousReferences: [], importReportIds: [], lastUploadAt: "2026-08-01T00:00:00",
  uploadedAt: "2026-08-01T00:00:00", hasErrorFile: false, productKey: null,
  warrantyStatus: "PENDING", warrantyUpdatedCount: 0, warrantyTotalCount: 25,
  warrantyDurationConfiguredCount: 25,
};

function invoicePage<T>(content: T[]) {
  return { content, page: 0, size: 50, totalElements: content.length, totalPages: 1, first: true, last: true };
}

function renderPurchase() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter><Purchase /></MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

describe("Purchase warranty badge wiring", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    badgeSpy.mockClear();
    vi.mocked(tradingPartnerService.getAll).mockResolvedValue([]);
    vi.mocked(purchaseService.getPage).mockResolvedValue(invoicePage([purchaseBatch]) as never);
  });

  afterEach(cleanup);

  it("passes warrantyDurationConfiguredCount from the batch response to the badge", async () => {
    renderPurchase();

    await screen.findByRole("link", { name: "INV-100" });

    expect(badgeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "PENDING",
        updatedCount: 0,
        totalCount: 25,
        durationConfiguredCount: 25,
      }),
    );
  });

  it("issues exactly one purchase-batches request, not one warranty request per row", async () => {
    renderPurchase();

    await screen.findByRole("link", { name: "INV-100" });

    expect(purchaseService.getPage).toHaveBeenCalledTimes(1);
  });

  it("displays the updated duration progress after returning from online warranty edit", async () => {
    const { client } = renderPurchase();
    await screen.findByRole("link", { name: "INV-100" });
    expect(badgeSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ durationConfiguredCount: 25 }),
    );

    vi.mocked(purchaseService.getPage).mockResolvedValue(invoicePage([
      { ...purchaseBatch, warrantyStatus: "COMPLETED", warrantyUpdatedCount: 25, warrantyDurationConfiguredCount: 25 },
    ]) as never);
    await client.invalidateQueries({ queryKey: ["purchase-batches"] });
    await waitFor(() => expect(badgeSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: "COMPLETED", updatedCount: 25, durationConfiguredCount: 25 }),
    ));
  });

  it("loads the next page and keeps its invoice links", async () => {
    vi.mocked(purchaseService.getPage).mockImplementation(async (page) => ({
      ...invoicePage([{ ...purchaseBatch, invoiceNumber: page === 0 ? "INV-100" : "INV-older",
        batchNumber: page === 0 ? "INV-100" : "INV-older" }]),
      page, totalElements: 51, totalPages: 2, first: page === 0, last: page === 1,
    }) as never);
    renderPurchase();
    await screen.findByRole("link", { name: "INV-100" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("link", { name: "INV-older" })).toBeInTheDocument();
    expect(purchaseService.getPage).toHaveBeenCalledWith(1, 50);
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("shows corrected upload failures and leaves the chosen file available for retry", async () => {
    vi.mocked(purchaseService.getPage).mockResolvedValue(invoicePage([
      { ...purchaseBatch, failedRecords: 1, hasErrorFile: true },
    ]) as never);
    vi.mocked(purchaseService.reupload).mockRejectedValueOnce(new Error("upload rejected"));
    renderPurchase();
    fireEvent.click(await screen.findByRole("button", { name: "Reupload Corrected" }));
    fireEvent.change(screen.getByLabelText("Corrected Excel file"), {
      target: { files: [new File(["corrected"], "correction.xlsx")] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to upload the corrected Excel file");
    expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled();
  });
});
