import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WarrantySummaryBar } from "./WarrantySummaryBar";
import type { WarrantyCompletionStatus } from "../../types/batchDetail";
import type { ImportReport } from "../../types/purchaseBatch";

function baseStatus(overrides: Partial<WarrantyCompletionStatus> = {}): WarrantyCompletionStatus {
  return {
    warrantyType: "SUPPLIER",
    status: "PENDING",
    eligibleCount: 25,
    completedCount: 0,
    pendingCount: 25,
    durationConfiguredCount: 0,
    commonStartDate: null,
    startDatesMixed: false,
    ...overrides,
  };
}

function auditOnlyReport(overrides: Partial<ImportReport> = {}): ImportReport {
  return {
    id: "r1",
    batchId: "B1",
    originalFileName: null,
    importType: "WARRANTY_UPDATE",
    status: "COMPLETED",
    uploadedAt: "2026-01-01T00:00:00Z",
    uploadedBy: "system",
    totalRows: 5,
    successfulRows: 5,
    errorRows: 0,
    hasSourceFile: false,
    hasErrorFile: false,
    invoiceReferenceAtUpload: null,
    currentBatchNumber: "B1",
    currentInvoiceNumber: "INV-1",
    ...overrides,
  };
}

function renderBar(
  status: WarrantyCompletionStatus,
  overrides: Partial<{
    onEditWarrantyOnline: () => void;
    warrantyReports: ImportReport[];
  }> = {}
) {
  const onEditWarrantyOnline = overrides.onEditWarrantyOnline ?? vi.fn();
  render(
    <WarrantySummaryBar
      title="Invoice INV-1"
      status={status}
      warrantyType="SUPPLIER"
      invoiceNumber="INV-1"
      partnerName="Acme Supplies"
      warrantyReports={overrides.warrantyReports ?? []}
      currentBatchNumber="B1"
      onEditWarrantyOnline={onEditWarrantyOnline}
      onSaveStartDate={vi.fn()}
    />
  );
  return { onEditWarrantyOnline };
}

describe("WarrantySummaryBar", () => {
  it("shows Warranty Pending when no durations are configured", () => {
    renderBar(baseStatus({ status: "PENDING", durationConfiguredCount: 0, completedCount: 0 }));
    expect(screen.getByText(/Warranty Pending/)).toBeInTheDocument();
    expect(screen.getByText(/Duration 0\/25/)).toBeInTheDocument();
  });

  it("shows Warranty Duration Partial with 10/25 when some durations are configured", () => {
    renderBar(baseStatus({ status: "PENDING", durationConfiguredCount: 10, completedCount: 0 }));
    expect(screen.getByText(/Warranty Duration Partial/)).toBeInTheDocument();
    expect(screen.getByText(/Duration 10\/25/)).toBeInTheDocument();
  });

  it("shows Start Date Pending with 25/25 when all durations configured but no start date", () => {
    renderBar(baseStatus({ status: "PENDING", durationConfiguredCount: 25, completedCount: 0 }));
    expect(screen.getByText(/Start Date Pending/)).toBeInTheDocument();
    expect(screen.getByText(/Duration 25\/25/)).toBeInTheDocument();
  });

  it("shows Partially Complete with 10/25 completed", () => {
    renderBar(baseStatus({ status: "PARTIAL", durationConfiguredCount: 25, completedCount: 10 }));
    expect(screen.getByText(/Partially Complete/)).toBeInTheDocument();
    expect(screen.getByText(/Complete 10\/25/)).toBeInTheDocument();
  });

  it("shows Warranty Complete with 25/25 when fully completed", () => {
    renderBar(baseStatus({ status: "COMPLETED", durationConfiguredCount: 25, completedCount: 25 }));
    expect(screen.getByText(/Warranty Complete/)).toBeInTheDocument();
    expect(screen.getByText(/25\/25/)).toBeInTheDocument();
  });

  it("never displays Warranty Complete based on duration alone", () => {
    renderBar(baseStatus({ status: "PENDING", durationConfiguredCount: 25, completedCount: 0 }));
    expect(screen.queryByText(/Warranty Complete/)).not.toBeInTheDocument();
  });

  it("displays Set/Edit Start Date action", () => {
    renderBar(baseStatus({ status: "PENDING", durationConfiguredCount: 25, completedCount: 0 }));
    expect(screen.getByRole("button", { name: /(?:set|edit) start date/i })).toBeInTheDocument();
  });

  it("keeps Start Date disabled when no durations are configured", () => {
    renderBar(baseStatus({ status: "PENDING", durationConfiguredCount: 0, completedCount: 0 }));
    expect(screen.queryByText(/Set Start Date|Edit Start Date/)).not.toBeInTheDocument();
  });

  it("enables Start Date when durationConfiguredCount is greater than zero", () => {
    renderBar(baseStatus({ status: "PENDING", durationConfiguredCount: 25, completedCount: 0 }));
    expect(screen.getByText(/Set Start Date|Edit Start Date/)).toBeInTheDocument();
  });

  it("shows Edit Warranty Online when eligibleCount is greater than zero", () => {
    renderBar(baseStatus({ eligibleCount: 25 }));
    expect(screen.getByText("Edit Warranty Online")).toBeInTheDocument();
  });

  it("calls onEditWarrantyOnline when Edit Warranty Online is clicked", () => {
    const { onEditWarrantyOnline } = renderBar(baseStatus({ eligibleCount: 25 }));
    fireEvent.click(screen.getByText("Edit Warranty Online"));
    expect(onEditWarrantyOnline).toHaveBeenCalledTimes(1);
  });

  it("keeps Edit Warranty Online visible when status is Complete", () => {
    renderBar(baseStatus({ status: "COMPLETED", eligibleCount: 25, durationConfiguredCount: 25, completedCount: 25 }));
    expect(screen.getByText("Edit Warranty Online")).toBeInTheDocument();
  });

  it("does not show Edit Warranty Online when there are no eligible devices", () => {
    renderBar(baseStatus({ status: "PENDING", eligibleCount: 0, durationConfiguredCount: 0, completedCount: 0 }));
    expect(screen.queryByText("Edit Warranty Online")).not.toBeInTheDocument();
  });

  it("does not display Upload Warranty", () => {
    renderBar(baseStatus());
    expect(screen.queryByText(/Upload Warranty/)).not.toBeInTheDocument();
  });

  it("does not display Update Warranty", () => {
    renderBar(baseStatus({ status: "PARTIAL", durationConfiguredCount: 25, completedCount: 10 }));
    expect(screen.queryByText(/Update Warranty/)).not.toBeInTheDocument();
  });

  it("does not display Manage Warranty", () => {
    renderBar(baseStatus());
    expect(screen.queryByText(/Manage Warranty/)).not.toBeInTheDocument();
  });

  it("does not display Download Warranty Excel", () => {
    renderBar(baseStatus());
    expect(screen.queryByText(/Download Warranty Excel/)).not.toBeInTheDocument();
  });

  it("does not render a file input", () => {
    renderBar(baseStatus());
    expect(screen.queryByRole("textbox", { hidden: true })).not.toBeInTheDocument();
    const inputs = document.querySelectorAll('input[type="file"]');
    expect(inputs.length).toBe(0);
  });

  it("does not display Upload Warranty Excel", () => {
    renderBar(baseStatus());
    expect(screen.queryByText(/Upload Warranty Excel/)).not.toBeInTheDocument();
  });

  it("displays Warranty Activity with the report count", () => {
    renderBar(baseStatus(), { warrantyReports: [auditOnlyReport()] });
    expect(screen.getByText("Warranty Activity (1)")).toBeInTheDocument();
  });

  it("shows audit-only rows when Warranty Activity is expanded", () => {
    renderBar(baseStatus(), { warrantyReports: [auditOnlyReport()] });
    fireEvent.click(screen.getByText("Warranty Activity (1)"));
    expect(screen.getByText(/Audit only/)).toBeInTheDocument();
  });
});