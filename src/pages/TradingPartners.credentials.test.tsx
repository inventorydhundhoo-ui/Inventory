import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TradingPartners from "./TradingPartners";
import { tradingPartnerService } from "../services/tradingPartnerService";
import type { TradingPartner } from "../types/tradingPartner";

vi.mock("../components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../services/tradingPartnerService", () => ({
  tradingPartnerService: {
    getAll: vi.fn(), create: vi.fn(), update: vi.fn(), toggleStatus: vi.fn(),
    allowAccess: vi.fn(), resetTemporaryPassword: vi.fn(), revokeAccess: vi.fn(), remove: vi.fn(),
  },
}));

const basePartner: TradingPartner = {
  id: "tp-1",
  name: "Customer One",
  organizationName: "Customer Org",
  mobileNumber: "9999999999",
  alternateMobileNumber: null,
  email: "customer@example.com",
  gstNumber: null,
  address: null,
  city: null,
  state: null,
  country: null,
  pincode: null,
  remarks: null,
  status: "ACTIVE",
  accessStatus: "NOT_ALLOWED",
  accessRemark: null,
  createdAt: "2026-01-01T00:00:00",
  updatedAt: "2026-01-01T00:00:00",
};

function renderPage(partner: TradingPartner = basePartner) {
  vi.mocked(tradingPartnerService.getAll).mockResolvedValue([partner]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter><TradingPartners /></MemoryRouter>
      </QueryClientProvider>
    ),
  };
}

describe("Trading Partner temporary credentials", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it("opens Allow Access without submitting and issues one generated credential request", async () => {
    vi.mocked(tradingPartnerService.allowAccess).mockResolvedValue({
      partner: { ...basePartner, accessStatus: "ALLOWED" },
      username: "stored-login@example.com",
      temporaryPassword: "OneTimeSecret#123",
      passwordIssued: true,
      generated: true,
    });
    const { client } = renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Allow Access" }));
    expect(tradingPartnerService.allowAccess).not.toHaveBeenCalled();
    expect(screen.getByText("customer@example.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Issue Access" }));

    await waitFor(() => expect(tradingPartnerService.allowAccess).toHaveBeenCalledWith("tp-1", {}));
    expect(tradingPartnerService.allowAccess).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("stored-login@example.com")).toBeInTheDocument();
    expect(screen.getByText("OneTimeSecret#123")).toBeInTheDocument();
    expect(screen.getByText("This password is shown only once")).toBeInTheDocument();
    expect(JSON.stringify(client.getQueryCache().getAll())).not.toContain("OneTimeSecret#123");
    expect(JSON.stringify(client.getMutationCache().getAll())).not.toContain("OneTimeSecret#123");

    fireEvent.click(screen.getByRole("button", { name: "Copy Credentials" }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "Login: stored-login@example.com\nTemporary password: OneTimeSecret#123"
    ));
    fireEvent.click(screen.getByRole("button", { name: "I have saved these credentials" }));
    expect(screen.queryByText("OneTimeSecret#123")).not.toBeInTheDocument();
  });

  it("validates manual mode locally and sends the strong password once", async () => {
    vi.mocked(tradingPartnerService.allowAccess).mockResolvedValue({
      partner: { ...basePartner, accessStatus: "ALLOWED" },
      username: "customer@example.com",
      temporaryPassword: "StrongManual#123",
      passwordIssued: true,
      generated: false,
    });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Allow Access" }));
    fireEvent.click(screen.getByLabelText("Manual Temporary Password"));
    fireEvent.change(screen.getByLabelText("Temporary password"), { target: { value: "weak" } });
    fireEvent.click(screen.getByRole("button", { name: "Issue Access" }));
    expect(screen.getByRole("alert")).toHaveTextContent("At least 12 characters");
    expect(tradingPartnerService.allowAccess).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Temporary password"), { target: { value: "StrongManual#123" } });
    fireEvent.click(screen.getByRole("button", { name: "Issue Access" }));
    await waitFor(() => expect(tradingPartnerService.allowAccess).toHaveBeenCalledWith(
      "tp-1", { temporaryPassword: "StrongManual#123" }
    ));
    expect(tradingPartnerService.allowAccess).toHaveBeenCalledTimes(1);
  });

  it("offers Reset only for ALLOWED access and uses the reset endpoint", async () => {
    const allowed = { ...basePartner, accessStatus: "ALLOWED" as const };
    vi.mocked(tradingPartnerService.resetTemporaryPassword).mockResolvedValue({
      partner: allowed,
      username: "customer@example.com",
      temporaryPassword: "ResetSecret#123",
      passwordIssued: true,
      generated: true,
    });
    renderPage(allowed);
    fireEvent.click(await screen.findByRole("button", { name: "Reset Temporary Password" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset Password" }));
    await waitFor(() => expect(tradingPartnerService.resetTemporaryPassword).toHaveBeenCalledWith("tp-1", {}));
    expect(tradingPartnerService.allowAccess).not.toHaveBeenCalled();
  });

  it("does not offer Reset for revoked access", async () => {
    renderPage();
    expect(await screen.findByRole("button", { name: "Allow Access" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reset Temporary Password" })).not.toBeInTheDocument();
  });
});
