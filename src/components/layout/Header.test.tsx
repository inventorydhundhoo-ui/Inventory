import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Header } from "./Header";
import { useOptionalAuth } from "../../context/AuthContext";
import { authContextValue } from "../../test/authTestUtils";
import type { AuthUser } from "../../types/auth";

vi.mock("../../context/AuthContext", () => ({
  useOptionalAuth: vi.fn(),
}));

vi.mock("./GlobalSearch", () => ({
  GlobalSearch: () => <div data-testid="global-search" />,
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

describe("Header", () => {
  it("displays the authenticated user's organization name", () => {
    vi.mocked(useOptionalAuth).mockReturnValue(authContextValue({ user: adminUser(), logout: vi.fn() }));
    render(<Header title="Dashboard" onMenuClick={() => {}} />);
    expect(screen.getByText("Acme Inc")).toBeInTheDocument();
  });

  it("still displays the page title alongside the organization name", () => {
    vi.mocked(useOptionalAuth).mockReturnValue(authContextValue({ user: adminUser(), logout: vi.fn() }));
    render(<Header title="Dashboard" onMenuClick={() => {}} />);
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
  });
});
