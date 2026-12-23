import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { deletionService } from "../../services/deletionService";
import { ExcelPreviewModal } from "./ExcelPreviewModal";

vi.mock("../../services/deletionService", () => ({
  deletionService: { previewFile: vi.fn(), fileUrl: () => "/download" },
}));

it("allows all 840 uploaded rows to be viewed with their original sequence", async () => {
  vi.mocked(deletionService.previewFile).mockImplementation(async (reportId, page) => {
    const displayedRows = Math.min(200, 840 - page * 200);
    return {
      reportId, page, pageSize: 200, totalRows: 840, displayedRows, truncated: true,
      fileName: "invoice.xlsx", sheetName: "Sheet1", headers: ["IMEI/Serial Number"],
      rows: Array.from({ length: displayedRows }, (_, row) => [`Device ${page * 200 + row + 1}`]),
    };
  });
  render(<ExcelPreviewModal reportId="report" onClose={() => {}} />);
  expect(await screen.findByText("Device 200")).toBeInTheDocument();
  for (let page = 1; page < 5; page++) {
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText(`Page ${page + 1} of 5`)).toBeInTheDocument();
  }
  expect(screen.getByText("Device 840")).toBeInTheDocument();
  expect(screen.getByText(/Showing rows 801–840 of 840/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});
