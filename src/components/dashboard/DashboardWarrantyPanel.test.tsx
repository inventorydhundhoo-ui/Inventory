import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { DashboardWarrantyPanel } from "./DashboardWarrantyPanel";
import type { WarrantySummaryStats } from "../../types/dashboard";

function warranty(overrides: Partial<WarrantySummaryStats> = {}): WarrantySummaryStats {
  return {
    customerActive: 938,
    supplierActive: 684,
    expiringSoon: 0,
    dhundhooLiability: 126,
    supplierNotConfigured: 0,
    ...overrides,
  };
}

function renderPanel(props: Partial<Parameters<typeof DashboardWarrantyPanel>[0]> = {}) {
  return render(
    <MemoryRouter>
      <DashboardWarrantyPanel warranty={warranty()} loading={false} {...props} />
    </MemoryRouter>
  );
}

describe("DashboardWarrantyPanel", () => {
  it("renders supplier, customer and liability values separately", () => {
    renderPanel();
    expect(screen.getByText("684")).toBeInTheDocument();
    expect(screen.getByText("938")).toBeInTheDocument();
    expect(screen.getByText("126")).toBeInTheDocument();
  });

  it("links to the canonical warranty report route", () => {
    renderPanel();
    expect(screen.getByRole("link", { name: /open warranty report/i })).toHaveAttribute(
      "href",
      "/reports?tab=warranty"
    );
  });

  it("renders stable skeleton rows while loading instead of zero values", () => {
    renderPanel({ warranty: undefined, loading: true });
    expect(screen.queryByText("Supplier Warranty")).not.toBeInTheDocument();
  });

    it("does not truncate the warranty caption text (wraps instead, for 320px readability)", () => {
    renderPanel();
    const caption = screen.getByText("Covered by supplier");
    expect(caption.className).not.toMatch(/\btruncate\b/);
    expect(caption.className).toMatch(/\bbreak-words\b/);
  });
});