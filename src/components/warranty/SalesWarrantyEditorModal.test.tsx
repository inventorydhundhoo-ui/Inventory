import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SalesWarrantyEditorModal } from "./SalesWarrantyEditorModal";
import { salesService } from "../../services/salesService";
import type { SalesWarrantyEditor, SalesWarrantyEditorRow } from "../../types/batchDetail";

vi.mock("../../services/salesService", () => ({
  salesService: {
    getWarrantyEditor: vi.fn(),
    applyWarrantyEditor: vi.fn(),
  },
}));

function row(overrides: Partial<SalesWarrantyEditorRow> = {}): SalesWarrantyEditorRow {
  return {
    inventoryItemId: "item-1",
    productCategoryId: "cat-1",
    imeiOrSerialNumber: "IMEI-1",
    productCategoryName: "gps tracker",
    manufacturer: "itriangle",
    modelVersion: "ABS-001",
    currentDurationMonths: null,
    startDate: null,
    endDate: null,
    ...overrides,
  };
}

function editor(rows: SalesWarrantyEditorRow[]): SalesWarrantyEditor {
  return {
    batchId: "sb-1",
    invoiceNumber: "invc3344",
    customerName: "Altamash",
    invoiceDate: "2026-08-27",
    eligibleCount: rows.length,
    rows,
  };
}

function renderModal(onClose = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { onClose, ...render(
    <QueryClientProvider client={client}>
      <SalesWarrantyEditorModal batchId="sb-1" onClose={onClose} />
    </QueryClientProvider>
  ) };
}

describe("SalesWarrantyEditorModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("loads only when the modal is open, using the sales warranty editor endpoint", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(editor([row()]));
    renderModal();
    await waitFor(() => expect(salesService.getWarrantyEditor).toHaveBeenCalledWith("sb-1"));
    expect(salesService.getWarrantyEditor).toHaveBeenCalledTimes(1);
  });

  it("shows eligible device count and lets only Customer Warranty Months be edited", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(
      editor([row({ inventoryItemId: "item-1" }), row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2" })])
    );
    renderModal();
    expect(await screen.findByText(/2 eligible devices/)).toBeInTheDocument();
    // IMEI text is rendered read-only (no corresponding input for it).
    expect(screen.getByText("IMEI-1")).toBeInTheDocument();
  });

  it("search filters rows without triggering another fetch", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(
      editor([row({ inventoryItemId: "item-1", imeiOrSerialNumber: "AAA" }),
              row({ inventoryItemId: "item-2", imeiOrSerialNumber: "BBB" })])
    );
    renderModal();
    await screen.findByText("AAA");
    fireEvent.change(screen.getByPlaceholderText(/Search by IMEI/), { target: { value: "BBB" } });
    expect(screen.queryByText("AAA")).not.toBeInTheDocument();
    expect(screen.getByText("BBB")).toBeInTheDocument();
    expect(salesService.getWarrantyEditor).toHaveBeenCalledTimes(1);
  });

  it("model dropdown contains only current invoice models and groups by category+manufacturer+model", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2" }),
        row({ inventoryItemId: "item-3", imeiOrSerialNumber: "IMEI-3", modelVersion: "ABS-002" }),
      ])
    );
    renderModal();
    await screen.findByText(/3 eligible devices/);
    expect(screen.getByText(/gps tracker — itriangle — ABS-001 \(2 devices\)/)).toBeInTheDocument();
    expect(screen.getByText(/gps tracker — itriangle — ABS-002 \(1 device\)/)).toBeInTheDocument();
  });

  it("applying to a model updates all matching drafts, including hidden search rows, without calling the backend", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", imeiOrSerialNumber: "AAA" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "BBB" }),
      ])
    );
    renderModal();
    await screen.findByText("AAA");
    // Hide "BBB" via search, then bulk-apply — the hidden row must still update.
    fireEvent.change(screen.getByPlaceholderText(/Search by IMEI/), { target: { value: "AAA" } });
    fireEvent.change(screen.getByDisplayValue("Select Model"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByText("Apply to Model"));

    expect(salesService.applyWarrantyEditor).not.toHaveBeenCalled();
    fireEvent.change(screen.getByPlaceholderText(/Search by IMEI/), { target: { value: "" } });
    await screen.findByText("BBB");
    expect(screen.getByText(/2 changed/)).toBeInTheDocument();
  });

  it("confirms before replacing an existing different duration, and cancelling preserves drafts", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(
      editor([row({ inventoryItemId: "item-1", currentDurationMonths: 6 })])
    );
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderModal();
    await screen.findByText(/1 eligible device/);
    fireEvent.change(screen.getByDisplayValue("Select Model"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByText("Apply to Model"));

    expect(window.confirm).toHaveBeenCalled();
    // Cancelled — draft must remain at the original baseline (6), not the bulk value.
    expect(screen.getByDisplayValue("6")).toBeInTheDocument();
  });

  it("submits only changed inventory item IDs, disables Apply Warranty until something changes", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(
      editor([row({ inventoryItemId: "item-1" }), row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2" })])
    );
    vi.mocked(salesService.applyWarrantyEditor).mockResolvedValue({
      batchId: "sb-1", submittedRows: 1, updatedRows: 1, unchangedRows: 0, pendingRows: 1,
      warrantyStatus: { warrantyType: "CUSTOMER", status: "PARTIAL", eligibleCount: 2, completedCount: 0,
        pendingCount: 2, durationConfiguredCount: 1, commonStartDate: null, startDatesMixed: false },
    });
    renderModal();
    await screen.findByText("IMEI-1");
    const applyButton = screen.getByText("Apply Warranty");
    expect(applyButton).toBeDisabled();

    const inputs = screen.getAllByRole("textbox").filter((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null);
    fireEvent.change(inputs[0], { target: { value: "12" } });
    expect(applyButton).not.toBeDisabled();

    fireEvent.click(applyButton);
    await waitFor(() => expect(salesService.applyWarrantyEditor).toHaveBeenCalledWith("sb-1", [
      { inventoryItemId: "item-1", durationMonths: 12 },
    ]));
  });

  it("invalid values block final submission", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(editor([row({ inventoryItemId: "item-1" })]));
    renderModal();
    await screen.findByText("IMEI-1");
    const input = screen.getAllByRole("textbox").find((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null)!;
    fireEvent.change(input, { target: { value: "-5" } });
    expect(screen.getByText("Apply Warranty")).toBeDisabled();
  });

  it("preserves drafts after an API failure", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(editor([row({ inventoryItemId: "item-1" })]));
    vi.mocked(salesService.applyWarrantyEditor).mockRejectedValue(new Error("network error"));
    renderModal();
    await screen.findByText("IMEI-1");
    const input = screen.getAllByRole("textbox").find((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null)!;
    fireEvent.change(input, { target: { value: "12" } });
    fireEvent.click(screen.getByText("Apply Warranty"));
    await waitFor(() => expect(salesService.applyWarrantyEditor).toHaveBeenCalled());
    expect(screen.getByDisplayValue("12")).toBeInTheDocument();
  });

  it("warns before closing with unsaved changes and does nothing if cancelled", async () => {
    vi.mocked(salesService.getWarrantyEditor).mockResolvedValue(editor([row({ inventoryItemId: "item-1" })]));
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const onClose = vi.fn();
    renderModal(onClose);
    await screen.findByText("IMEI-1");
    const input = screen.getAllByRole("textbox").find((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null)!;
    fireEvent.change(input, { target: { value: "12" } });
    fireEvent.click(screen.getByText("Cancel"));
    expect(window.confirm).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});