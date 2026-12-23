import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { reportService, type InventoryReportDeviceRow, type InventoryReportGroupRow } from "../../services/reportService";
import { InventoryReportTab } from "./InventoryReportTab";

vi.mock("../../services/productCategoryService", () => ({
  productCategoryService: { getAll: async () => [] },
}));
vi.mock("../../services/reportService", () => ({
  reportService: {
    getInventoryOverview: vi.fn(), getInventoryProductDetail: vi.fn(), getInventoryProductDevices: vi.fn(),
    getInventoryPartnerOptions: async () => [],
  },
}));

it("requests page two and shows the new rows when the response arrives", async () => {
  function overview(page: number) {
    return {
      snapshot: "overview-snapshot",
      summary: { totalProducts: 400, availableStock: 400, soldStock: 0, lowStockCount: 0, outOfStockCount: 0 },
      groups: {
        content: [{ productKey: `model-${page}`, manufacturer: `Maker ${page + 1}`,
          productType: "SERIALIZED", status: "AVAILABLE" } as InventoryReportGroupRow],
        page, size: 20, totalElements: 400, totalPages: 20, first: page === 0, last: page === 19,
      },
    };
  }
  let finish!: (data: ReturnType<typeof overview>) => void;
  const otherPage = new Promise<ReturnType<typeof overview>>(resolve => { finish = resolve; });
  vi.mocked(reportService.getInventoryOverview).mockResolvedValueOnce(overview(0)).mockReturnValueOnce(otherPage);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><InventoryReportTab /></QueryClientProvider>);
  expect(await screen.findByText("Page 1 of 20")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Loading page 2…")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  expect(reportService.getInventoryOverview).toHaveBeenLastCalledWith({}, 1, 20, "product", "asc",
    expect.any(AbortSignal), "overview-snapshot");

  finish(overview(1));
  expect(await screen.findByText("Page 2 of 20")).toBeInTheDocument();
  expect(screen.getByText("Maker 2")).toBeInTheDocument();
});

it("advances the device table inside the inventory View drawer", async () => {
  const product = {
    productKey: "tracker", manufacturer: "Maker", productType: "SERIALIZED", status: "AVAILABLE",
  } as InventoryReportGroupRow;
  vi.mocked(reportService.getInventoryOverview).mockResolvedValue({
    summary: { totalProducts: 1, availableStock: 400, soldStock: 0, lowStockCount: 0, outOfStockCount: 0 },
    groups: { content: [product], page: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true },
  });
  vi.mocked(reportService.getInventoryProductDetail).mockResolvedValue({
    ...product, summary: product, quantityMovement: null, deviceCount: 400,
  });
  vi.mocked(reportService.getInventoryProductDevices).mockImplementation(async (_key, page) => ({
    content: [{ id: String(page), imeiOrSerialNumber: `SERIAL-${page + 1}`, status: "AVAILABLE" } as InventoryReportDeviceRow],
    page, size: 20, totalElements: 400, totalPages: 20, first: page === 0, last: false,
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><InventoryReportTab /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "View" }));
  expect(await screen.findByText("Page 1 of 20")).toBeInTheDocument();
  const drawerNext = screen.getAllByRole("button", { name: "Next" }).find(button => !(button as HTMLButtonElement).disabled)!;
  fireEvent.click(drawerNext);
  expect(await screen.findByText("Page 2 of 20")).toBeInTheDocument();
  expect(screen.getByText("SERIAL-2")).toBeInTheDocument();
  expect(screen.queryByText("SERIAL-1")).not.toBeInTheDocument();
});

it("applies the status and dates, hides old rows, and refreshes when applied again", async () => {
  const empty = {
    summary: { totalProducts: 0, availableStock: 0, soldStock: 0, lowStockCount: 0, outOfStockCount: 0 },
    groups: { content: [] as InventoryReportGroupRow[], page: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true },
  };
  let finish!: (result: typeof empty) => void;
  const response = new Promise<typeof empty>(resolve => { finish = resolve; });
  const request = vi.mocked(reportService.getInventoryOverview);
  request.mockReset().mockResolvedValueOnce({
    ...empty,
    groups: {
      ...empty.groups, totalElements: 1, totalPages: 1,
      content: [{ productKey: "old", manufacturer: "Unfiltered maker", status: "AVAILABLE" } as InventoryReportGroupRow],
    },
  }).mockReturnValueOnce(response).mockResolvedValueOnce(empty);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><InventoryReportTab /></QueryClientProvider>);
  expect(await screen.findByText("Unfiltered maker")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /All Statuses/ }));
  const filterPanel = within(screen.getByRole("form", { name: "Inventory filters" }));
  fireEvent.click(filterPanel.getByRole("button", { name: "Sold" }));
  fireEvent.change(screen.getByLabelText("From Date"), { target: { value: "2026-11-01" } });
  fireEvent.change(screen.getByLabelText("To Date"), { target: { value: "2026-11-27" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply Filters" }));
  expect(await screen.findByText("Updating inventory results…")).toBeInTheDocument();
  expect(screen.queryByText("Unfiltered maker")).not.toBeInTheDocument();
  const filters = { statuses: ["SOLD"], partnerMode: "CUSTOMERS", fromDate: "2026-11-01", toDate: "2026-11-27" };
  expect(request).toHaveBeenLastCalledWith(filters, 0, 20, "product", "asc", expect.any(AbortSignal));
  finish(empty);
  expect(await screen.findByText(/No inventory records found/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Apply Filters" }));
  expect(request).toHaveBeenCalledTimes(3);
});
