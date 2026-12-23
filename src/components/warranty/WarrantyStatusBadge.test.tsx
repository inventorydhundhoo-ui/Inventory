import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WarrantyStatusBadge } from "./WarrantyStatusBadge";

describe("WarrantyStatusBadge", () => {
  it("shows Warranty Unavailable when response fields are missing", () => {
    render(
      <WarrantyStatusBadge status={undefined} updatedCount={undefined} totalCount={undefined} onClick={vi.fn()} />
    );
    expect(screen.getByText("Warranty Unavailable")).toBeInTheDocument();
  });

  it("shows Not Applicable when there are no eligible devices", () => {
    render(
      <WarrantyStatusBadge status="NOT_APPLICABLE" updatedCount={0} totalCount={0} onClick={vi.fn()} />
    );
    expect(screen.getByText(/Not Applicable/)).toBeInTheDocument();
  });

  it("shows Warranty Pending when no duration is configured", () => {
    render(
      <WarrantyStatusBadge
        status="PENDING"
        updatedCount={0}
        totalCount={25}
        durationConfiguredCount={0}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText(/Warranty Pending · 0 \/ 25/)).toBeInTheDocument();
  });

  it("shows Warranty Duration Partial when some durations are configured", () => {
    render(
      <WarrantyStatusBadge
        status="PENDING"
        updatedCount={0}
        totalCount={25}
        durationConfiguredCount={10}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText(/Warranty Duration Partial · 10 \/ 25/)).toBeInTheDocument();
  });

  it("shows Start Date Pending when all durations are configured but none completed", () => {
    render(
      <WarrantyStatusBadge
        status="PENDING"
        updatedCount={0}
        totalCount={25}
        durationConfiguredCount={25}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText(/Start Date Pending · 25 \/ 25/)).toBeInTheDocument();
  });

  it("shows Partially Complete when some warranties are fully completed", () => {
    render(
      <WarrantyStatusBadge
        status="PARTIAL"
        updatedCount={10}
        totalCount={25}
        durationConfiguredCount={25}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText(/Partially Complete · 10 \/ 25/)).toBeInTheDocument();
  });

  it("shows Warranty Complete when all warranties are fully completed", () => {
    render(
      <WarrantyStatusBadge
        status="COMPLETED"
        updatedCount={25}
        totalCount={25}
        durationConfiguredCount={25}
        onClick={vi.fn()}
      />
    );
    expect(screen.getByText(/Warranty Complete · 25 \/ 25/)).toBeInTheDocument();
  });

  it("still calls the navigation handler when clicked", () => {
    const onClick = vi.fn();
    render(
      <WarrantyStatusBadge status="PENDING" updatedCount={0} totalCount={25} onClick={onClick} />
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("compiles and renders for existing Sales usage without the optional duration count", () => {
    render(
      <WarrantyStatusBadge status="PARTIAL" updatedCount={5} totalCount={10} onClick={vi.fn()} />
    );
    expect(screen.getByText(/Partially Complete · 5 \/ 10/)).toBeInTheDocument();
  });
});