import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ManualSale from "./ManualSale";
import { inventoryService } from "../services/inventoryService";
import { salesService } from "../services/salesService";
import type { ManualSaleDevice } from "../types/manualSale";

vi.mock("../components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("../services/inventoryService", () => ({
  inventoryService: { getManualSaleDevices: vi.fn(), getGrouped: vi.fn() },
}));
vi.mock("../services/salesService", () => ({
  salesService: { exportManualSale: vi.fn(), createManualSale: vi.fn() },
}));
vi.mock("../services/tradingPartnerService", () => ({
  tradingPartnerService: { getAll: async () => [{ id: "buyer", name: "Customer Co" }] },
}));
vi.mock("../services/productCategoryService", () => ({
  productCategoryService: {
    getAll: async () => [{
      id: "tracker", name: "GPS Tracker", imeiRequired: true, active: true, setupIncomplete: false,
      manufacturers: [{ id: "maker", name: "Markon", models: [{ id: "model", name: "V5" }] }],
    }],
  },
}));

function device(id: string, expiry: string | null): ManualSaleDevice {
  return {
    id, imeiOrSerialNumber: id, supplierWarrantyEndDate: expiry,
    currentPurchaseInvoiceNumber: "purchase-1", purchaseTradingPartnerName: "Supplier", warranty: "12 Months",
  };
}

function renderSale() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><ManualSale /></MemoryRouter>
    </QueryClientProvider>,
  );
}

function chooseModel(row = 0) {
  fireEvent.change(screen.getAllByLabelText("Category")[row], { target: { value: "tracker" } });
  fireEvent.change(screen.getAllByLabelText("Manufacturer")[row], { target: { value: "maker" } });
  fireEvent.change(screen.getAllByLabelText("Model")[row], { target: { value: "model" } });
}

function selectCount(count: string, row = 0) {
  fireEvent.change(screen.getAllByLabelText("Number of devices")[row], { target: { value: count } });
  fireEvent.click(screen.getAllByRole("button", { name: "Select devices" })[row]);
}

describe("Manual Sale device selection", () => {
  beforeEach(() => vi.clearAllMocks());

  it("selects exactly 700 of 840, choosing the nearest future expiries and exporting those serials", async () => {
    const uncovered = Array.from({ length: 140 }, (_, i) => device(`uncovered-${i}`, i % 2 === 0 ? null : "2000-01-01"));
    const covered = [
      ...Array.from({ length: 699 }, (_, i) => device(`covered-${i}`, "2099-06-01")),
      device("soonest", "2099-03-01"),
    ];
    vi.mocked(inventoryService.getManualSaleDevices).mockResolvedValue([...uncovered, ...covered]);
    vi.mocked(salesService.exportManualSale).mockResolvedValue(undefined);
    const { container } = renderSale();
    await screen.findByRole("option", { name: "GPS Tracker" });
    fireEvent.change(screen.getByLabelText(/Customer \*/), { target: { value: "buyer" } });
    fireEvent.change(screen.getByLabelText(/Sales Invoice Date/), { target: { value: "2026-11-26" } });
    chooseModel();
    await screen.findByText("Available Devices (840)");

    fireEvent.change(container.querySelector("input[inputmode=numeric]")!, { target: { value: "700" } });
    fireEvent.click(screen.getByRole("button", { name: "Select devices" }));
    expect(screen.getByText("700 selected")).toBeInTheDocument();
    expect(container.querySelectorAll("input[type=checkbox]:checked")).toHaveLength(700);
    expect(container.querySelector("input[type=checkbox]")).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Export Sale Excel" }));

    await waitFor(() => expect(salesService.exportManualSale).toHaveBeenCalledTimes(1));
    const serials = vi.mocked(salesService.exportManualSale).mock.calls[0][0].lines[0].imeiOrSerialNumbers;
    expect(serials).toEqual(["soonest", ...covered.slice(0, -1).map((item) => item.imeiOrSerialNumber)]);
    expect(salesService.createManualSale).not.toHaveBeenCalled();
  }, 15_000);

  it("preserves manual edits and rejects invalid counts without changing the selection", async () => {
    vi.mocked(inventoryService.getManualSaleDevices).mockResolvedValue([
      device("no-expiry", null), device("later", "2099-06-01"), device("sooner", "2099-03-01"),
    ]);
    renderSale();
    await screen.findByRole("option", { name: "GPS Tracker" });
    chooseModel();
    await screen.findByText("Available Devices (3)");
    selectCount("1");
    expect(screen.getByRole("checkbox", { name: /sooner / })).toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: /later / }));
    expect(screen.getByText("2 selected")).toBeInTheDocument();

    selectCount("4");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a whole number from 1 to 3.");
    expect(screen.getByText("2 selected")).toBeInTheDocument();
    selectCount("1.5");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a whole number");
  });

  it("keeps devices claimed on another product row out of bulk selection", async () => {
    vi.mocked(inventoryService.getManualSaleDevices).mockResolvedValue([
      device("expired", "2000-01-01"), device("later", "2099-06-01"), device("sooner", "2099-03-01"),
    ]);
    renderSale();
    await screen.findByRole("option", { name: "GPS Tracker" });
    chooseModel();
    await screen.findByText("Available Devices (3)");
    selectCount("1");
    fireEvent.click(screen.getByRole("button", { name: /Add Product/ }));
    chooseModel(1);
    await screen.findByText("Available Devices (2)");
    selectCount("2", 1);

    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
    expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(3);
    expect(screen.getAllByText("1 selected")).toHaveLength(1);
    expect(screen.getAllByText("2 selected")).toHaveLength(1);
  });
});
