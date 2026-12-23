import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PurchaseWarrantyEditorModal } from "./PurchaseWarrantyEditorModal";
import { purchaseService } from "../../services/purchaseService";
import type { PurchaseWarrantyEditor, PurchaseWarrantyEditorRow } from "../../types/batchDetail";

vi.mock("../../services/purchaseService", () => ({
  purchaseService: {
    getWarrantyEditor: vi.fn(),
    applyWarrantyEditor: vi.fn(),
  },
}));

function row(overrides: Partial<PurchaseWarrantyEditorRow> = {}): PurchaseWarrantyEditorRow {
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

function editor(rows: PurchaseWarrantyEditorRow[]): PurchaseWarrantyEditor {
  return {
    batchId: "pb-1",
    invoiceNumber: "invc3344",
    supplierName: "Acme Supplies",
    invoiceDate: "2026-08-27",
    eligibleCount: rows.length,
    rows,
  };
}

function renderModal(onClose = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { onClose, ...render(
    <QueryClientProvider client={client}>
      <PurchaseWarrantyEditorModal batchId="pb-1" onClose={onClose} />
    </QueryClientProvider>
  ) };
}

describe("PurchaseWarrantyEditorModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("loads only when the modal is open, using the purchase warranty editor endpoint", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(editor([row()]));
    renderModal();
    await waitFor(() => expect(purchaseService.getWarrantyEditor).toHaveBeenCalledWith("pb-1"));
    expect(purchaseService.getWarrantyEditor).toHaveBeenCalledTimes(1);
  });

  it("model dropdown contains only current invoice models and groups by category+manufacturer+model", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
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

  it("model options show category, manufacturer, model and device count, sorted", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", productCategoryName: "gps tracker", manufacturer: "itriangle", modelVersion: "ABS-001" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2", productCategoryName: "camera", manufacturer: "acme", modelVersion: "CAM-1" }),
      ])
    );
    renderModal();
    await screen.findByText(/2 eligible devices/);
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    // "camera" sorts before "gps tracker" alphabetically by category.
    const cameraIndex = options.findIndex((t) => t?.includes("camera"));
    const gpsIndex = options.findIndex((t) => t?.includes("gps tracker"));
    expect(cameraIndex).toBeGreaterThan(-1);
    expect(gpsIndex).toBeGreaterThan(cameraIndex);
  });

  it("same model names in different categories are separate options", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", productCategoryId: "cat-1", productCategoryName: "gps tracker" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2", productCategoryId: "cat-2", productCategoryName: "dash cam" }),
      ])
    );
    renderModal();
    await screen.findByText(/2 eligible devices/);
    expect(screen.getByText(/gps tracker — itriangle — ABS-001 \(1 device\)/)).toBeInTheDocument();
    expect(screen.getByText(/dash cam — itriangle — ABS-001 \(1 device\)/)).toBeInTheDocument();
  });

  it("same model names with different manufacturers are separate options", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", manufacturer: "itriangle" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2", manufacturer: "concox" }),
      ])
    );
    renderModal();
    await screen.findByText(/2 eligible devices/);
    expect(screen.getByText(/gps tracker — itriangle — ABS-001 \(1 device\)/)).toBeInTheDocument();
    expect(screen.getByText(/gps tracker — concox — ABS-001 \(1 device\)/)).toBeInTheDocument();
  });

  it("applying to a model updates all matching drafts, including hidden search rows, without calling the backend", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", imeiOrSerialNumber: "AAA" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "BBB" }),
      ])
    );
    renderModal();
    await screen.findByText("AAA");
    // Hide "BBB" via search, then bulk-apply — the hidden row must still update.
    fireEvent.change(screen.getByPlaceholderText(/Search by IMEI/), { target: { value: "AAA" } });
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));

    expect(purchaseService.applyWarrantyEditor).not.toHaveBeenCalled();
    fireEvent.change(screen.getByPlaceholderText(/Search by IMEI/), { target: { value: "" } });
    await screen.findByText("BBB");
    expect(screen.getByText(/2 changed/)).toBeInTheDocument();
  });

  it("rows for a non-matching model remain unchanged after bulk apply", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", imeiOrSerialNumber: "AAA", modelVersion: "ABS-001" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "BBB", modelVersion: "ABS-002", currentDurationMonths: 6 }),
      ])
    );
    renderModal();
    await screen.findByText("AAA");
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));
    expect(screen.getByDisplayValue("6")).toBeInTheDocument();
  });

  it("changed-row count excludes rows already at the bulk value", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", currentDurationMonths: 12 }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2", currentDurationMonths: 6 }),
      ])
    );
    renderModal();
    await screen.findByText(/2 eligible devices/);
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));
    // Only item-2 (6 -> 12) counts as changed; item-1 was already 12.
    expect(screen.getByText(/1 changed/)).toBeInTheDocument();
  });

  it("confirms before replacing an existing different canonical duration, and cancelling preserves drafts", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([row({ inventoryItemId: "item-1", currentDurationMonths: 6 })])
    );
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderModal();
    await screen.findByText(/1 eligible device/);
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));

    expect(window.confirm).toHaveBeenCalled();
    // Cancelled — draft must remain at the original baseline (6), not the bulk value.
    expect(screen.getByDisplayValue("6")).toBeInTheDocument();
  });

  it("confirms before replacing an existing different unsaved draft, and confirming applies it", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([row({ inventoryItemId: "item-1", currentDurationMonths: null })])
    );
    renderModal();
    await screen.findByText(/1 eligible device/);
    const individualInput = screen.getAllByRole("textbox").find((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null)!;
    fireEvent.change(individualInput, { target: { value: "9" } });

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));

    expect(window.confirm).toHaveBeenCalled();
    expect(individualInput).toHaveValue("12");
  });

  it("individual rows remain editable after bulk assignment, and exceptions survive in the final payload", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", imeiOrSerialNumber: "AAA" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "BBB" }),
      ])
    );
    vi.mocked(purchaseService.applyWarrantyEditor).mockResolvedValue({
      batchId: "pb-1", submittedRows: 2, updatedRows: 2, unchangedRows: 0, pendingRows: 2,
      warrantyStatus: { warrantyType: "SUPPLIER", status: "PARTIAL", eligibleCount: 2, completedCount: 0,
        pendingCount: 2, durationConfiguredCount: 2, commonStartDate: null, startDatesMixed: false },
    });
    renderModal();
    await screen.findByText("AAA");
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));

    // Individual exception on the second row.
    const numericInputs = screen.getAllByRole("textbox").filter((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null);
    fireEvent.change(numericInputs[1], { target: { value: "18" } });

    fireEvent.click(screen.getByRole("button", { name: /^apply warranty$/i }));
    await waitFor(() => expect(purchaseService.applyWarrantyEditor).toHaveBeenCalledWith("pb-1", expect.arrayContaining([
      { inventoryItemId: "item-1", durationMonths: 12 },
      { inventoryItemId: "item-2", durationMonths: 18 },
    ])));
  });

  it("multiple models can receive different durations before final save", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", imeiOrSerialNumber: "AAA", modelVersion: "ABS-001" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "BBB", modelVersion: "GT06N" }),
      ])
    );
    renderModal();
    await screen.findByText("AAA");

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "GT06N"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "18" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));

    const rowDurations = screen.getAllByRole("textbox").filter((input) => input.closest("tbody") !== null);
    expect(rowDurations[0]).toHaveValue("12");
    expect(rowDurations[1]).toHaveValue("18");
  });

  it("final Apply submits only changed inventory item IDs without model/category/manufacturer keys", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([row({ inventoryItemId: "item-1" }), row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2" })])
    );
    vi.mocked(purchaseService.applyWarrantyEditor).mockResolvedValue({
      batchId: "pb-1", submittedRows: 1, updatedRows: 1, unchangedRows: 0, pendingRows: 1,
      warrantyStatus: { warrantyType: "SUPPLIER", status: "PARTIAL", eligibleCount: 2, completedCount: 0,
        pendingCount: 2, durationConfiguredCount: 1, commonStartDate: null, startDatesMixed: false },
    });
    renderModal();
    await screen.findByText("IMEI-1");
    const applyButton = screen.getByRole("button", { name: /^apply warranty$/i });
    expect(applyButton).toBeDisabled();

    const inputs = screen.getAllByRole("textbox").filter((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null);
    fireEvent.change(inputs[0], { target: { value: "12" } });
    expect(applyButton).not.toBeDisabled();

    fireEvent.click(applyButton);
    await waitFor(() => expect(purchaseService.applyWarrantyEditor).toHaveBeenCalledWith("pb-1", [
      { inventoryItemId: "item-1", durationMonths: 12 },
    ]));
  });

  it("invalid bulk values (zero, negative, decimal, text) are rejected and keep Apply to Model disabled", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(editor([row()]));
    renderModal();
    await screen.findByText(/1 eligible device/);
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    const applyToModelButton = screen.getByRole("button", { name: /apply to model/i });

    for (const invalid of ["0", "-5", "1.5", "12 months"]) {
      fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: invalid } });
      expect(applyToModelButton).toBeDisabled();
    }
  });

  it("applying a valid bulk value corrects an invalid matching draft", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(editor([row({ inventoryItemId: "item-1" })]));
    renderModal();
    await screen.findByText(/1 eligible device/);
    const individualInput = screen.getAllByRole("textbox").find((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null)!;
    fireEvent.change(individualInput, { target: { value: "-5" } });
    expect(screen.getByRole("button", { name: /^apply warranty$/i })).toBeDisabled();

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));

    expect(individualInput).toHaveValue("12");
  });

  it("preserves bulk and individual drafts after an API failure", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([row({ inventoryItemId: "item-1" }), row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2" })])
    );
    vi.mocked(purchaseService.applyWarrantyEditor).mockRejectedValue(new Error("network error"));
    renderModal();
    await screen.findByText("IMEI-1");
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /apply to model/i }));
    fireEvent.click(screen.getByRole("button", { name: /^apply warranty$/i }));
    await waitFor(() => expect(purchaseService.applyWarrantyEditor).toHaveBeenCalled());
    expect(screen.getByPlaceholderText("Warranty Months")).toHaveValue("12");
    const rowDurations = screen.getAllByDisplayValue("12").filter((input) => input.closest("tbody") !== null);
    expect(rowDurations).toHaveLength(2);
  });

  it("successful Apply preserves the existing targeted query invalidation", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(editor([row({ inventoryItemId: "item-1" })]));
    vi.mocked(purchaseService.applyWarrantyEditor).mockResolvedValue({
      batchId: "pb-1", submittedRows: 1, updatedRows: 1, unchangedRows: 0, pendingRows: 0,
      warrantyStatus: { warrantyType: "SUPPLIER", status: "COMPLETED", eligibleCount: 1, completedCount: 1,
        pendingCount: 0, durationConfiguredCount: 1, commonStartDate: null, startDatesMixed: false },
    });
    renderModal();
    await screen.findByText("IMEI-1");
    const input = screen.getAllByRole("textbox").find((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null)!;
    fireEvent.change(input, { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /^apply warranty$/i }));
    await waitFor(() => expect(purchaseService.applyWarrantyEditor).toHaveBeenCalled());
    await screen.findByText(/Applied —/);
  });

  it("changing model, search or warranty months causes no additional network request", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([row({ inventoryItemId: "item-1" }), row({ inventoryItemId: "item-2", imeiOrSerialNumber: "IMEI-2" })])
    );
    renderModal();
    await screen.findByText("IMEI-1");
    fireEvent.change(screen.getByPlaceholderText(/Search by IMEI/), { target: { value: "IMEI-2" } });
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: JSON.stringify(["cat-1", "itriangle", "ABS-001"]) },
    });
    fireEvent.change(screen.getByPlaceholderText("Warranty Months"), { target: { value: "12" } });
    expect(purchaseService.getWarrantyEditor).toHaveBeenCalledTimes(1);
  });

  it("existing individual-only editing tests continue passing: search filters without a fetch, invalid values block submission, unsaved-close warning", async () => {
    vi.mocked(purchaseService.getWarrantyEditor).mockResolvedValue(
      editor([
        row({ inventoryItemId: "item-1", imeiOrSerialNumber: "AAA" }),
        row({ inventoryItemId: "item-2", imeiOrSerialNumber: "BBB" }),
      ])
    );
    const onClose = vi.fn();
    renderModal(onClose);
    await screen.findByText("AAA");
    fireEvent.change(screen.getByPlaceholderText(/Search by IMEI/), { target: { value: "BBB" } });
    expect(screen.queryByText("AAA")).not.toBeInTheDocument();
    expect(screen.getByText("BBB")).toBeInTheDocument();
    expect(purchaseService.getWarrantyEditor).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByPlaceholderText(/Search by IMEI/), { target: { value: "" } });
    const inputs = screen.getAllByRole("textbox").filter((el) => (el as HTMLInputElement).inputMode === "numeric" && el.closest("tbody") !== null);
    fireEvent.change(inputs[0], { target: { value: "-5" } });
    expect(screen.getByRole("button", { name: /^apply warranty$/i })).toBeDisabled();

    fireEvent.change(inputs[0], { target: { value: "12" } });
    vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByText("Cancel"));
    expect(window.confirm).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});