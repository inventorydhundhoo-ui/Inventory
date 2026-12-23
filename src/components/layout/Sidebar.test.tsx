import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Sidebar } from "./Sidebar";
import { useOptionalAuth } from "../../context/AuthContext";
import type { AuthUser } from "../../types/auth";
import { authContextValue } from "../../test/authTestUtils";

vi.mock("../../context/AuthContext", () => ({
  useOptionalAuth: vi.fn(),
}));

function adminUser(): AuthUser {
  return {
    id: "1",
    username: "admin",
    email: "admin@example.com",
    fullName: "Admin User",
    role: "ADMIN",
    mustChangePassword: false,
    tradingPartnerId: null,
    organizationId: "o1",
    organizationSlug: "acme",
    organizationName: "Acme Inc",
  };
}

function renderSidebar() {
  return render(
    <MemoryRouter>
      <Sidebar mobileOpen={false} onClose={() => {}} />
    </MemoryRouter>
  );
}

describe("Sidebar", () => {
  it("displays the authenticated user's organization name instead of the hardcoded brand", () => {
    vi.mocked(useOptionalAuth).mockReturnValue(authContextValue({ user: adminUser() }));
    renderSidebar();
    expect(screen.getByText("Acme Inc")).toBeInTheDocument();
    expect(screen.queryByText("DHUNDHOO")).not.toBeInTheDocument();
  });

  it("falls back to the default brand name if organizationName is not yet available", () => {
    vi.mocked(useOptionalAuth).mockReturnValue(authContextValue({ user: null }));
    renderSidebar();
    expect(screen.getByText("DHUNDHOO")).toBeInTheDocument();
  });
});
