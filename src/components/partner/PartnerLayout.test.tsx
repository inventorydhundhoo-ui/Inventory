import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PartnerLayout } from "./PartnerLayout";
import { useAuth } from "../../context/AuthContext";
import { authContextValue } from "../../test/authTestUtils";
import { partnerPortalSettingsService } from "../../services/partnerPortalSettingsService";
import type { AuthUser } from "../../types/auth";

vi.mock("../../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../../services/partnerPortalSettingsService", () => ({
  partnerPortalSettingsService: { get: vi.fn() },
}));

function partnerUser(): AuthUser {
  return {
    id: "1",
    username: "partner",
    email: "partner@example.com",
    fullName: "Partner User",
    role: "TRADING_PARTNER",
    mustChangePassword: false,
    tradingPartnerId: "tp1",
    organizationId: "o1",
    organizationSlug: "acme",
    organizationName: "Acme Inc",
  };
}

function renderLayout() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PartnerLayout title="Batches">
          <div>content</div>
        </PartnerLayout>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("PartnerLayout", () => {
  it("displays the authenticated Trading Partner's organization name", async () => {
    vi.mocked(useAuth).mockReturnValue(authContextValue({ user: partnerUser(), logout: vi.fn() }));
    vi.mocked(partnerPortalSettingsService.get).mockResolvedValue({
      greetingMessage: null,
      supportEmail: null,
      supportPhone: null,
      supportAddress: null,
    });

    renderLayout();
    expect(await screen.findByText("Acme Inc Inventory Management")).toBeInTheDocument();
  });
});
