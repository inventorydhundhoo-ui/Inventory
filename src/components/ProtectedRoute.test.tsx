import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "./ProtectedRoute";
import { useAuth } from "../context/AuthContext";
import type { AuthUser } from "../types/auth";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

function user(role: string): AuthUser {
  return {
    id: "1",
    username: "u",
    email: "u@example.com",
    fullName: "U",
    role,
    mustChangePassword: false,
    tradingPartnerId: null,
    organizationId: "o1",
    organizationSlug: "acme",
    organizationName: "Acme",
  };
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/platform/organizations" element={<ProtectedRoute role="PLATFORM_ADMIN"><div>Platform Page</div></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><div>Dashboard Page</div></ProtectedRoute>} />
        <Route
          path="/partner"
          element={<ProtectedRoute role="TRADING_PARTNER"><div>Partner Page</div></ProtectedRoute>}
        />
        <Route
          path="/partner/change-password"
          element={<ProtectedRoute role="TRADING_PARTNER"><div>Change Password Page</div></ProtectedRoute>}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe("ProtectedRoute", () => {
  it("renders Admin content for an ADMIN user on /dashboard", () => {
    vi.mocked(useAuth).mockReturnValue({ user: user("ADMIN"), loading: false } as ReturnType<typeof useAuth>);
    renderAt("/dashboard");
    expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
  });

  it("renders Partner content for a TRADING_PARTNER user on /partner", () => {
    vi.mocked(useAuth).mockReturnValue({ user: user("TRADING_PARTNER"), loading: false } as ReturnType<typeof useAuth>);
    renderAt("/partner");
    expect(screen.getByText("Partner Page")).toBeInTheDocument();
  });

  it("redirects a TRADING_PARTNER away from an Admin-only route to /partner", () => {
    vi.mocked(useAuth).mockReturnValue({ user: user("TRADING_PARTNER"), loading: false } as ReturnType<typeof useAuth>);
    renderAt("/dashboard");
    expect(screen.getByText("Partner Page")).toBeInTheDocument();
  });

  it("blocks partner business content before mandatory password change", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: user("TRADING_PARTNER"),
      loading: false,
    } as ReturnType<typeof useAuth>);
    vi.mocked(useAuth).mockReturnValue({
      user: { ...user("TRADING_PARTNER"), mustChangePassword: true },
      loading: false,
    } as ReturnType<typeof useAuth>);
    renderAt("/partner");
    expect(screen.getByText("Change Password Page")).toBeInTheDocument();
    expect(screen.queryByText("Partner Page")).not.toBeInTheDocument();
  });

  it("redirects a completed partner away from the mandatory-change route", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: user("TRADING_PARTNER"),
      loading: false,
    } as ReturnType<typeof useAuth>);
    renderAt("/partner/change-password");
    expect(screen.getByText("Partner Page")).toBeInTheDocument();
    expect(screen.queryByText("Change Password Page")).not.toBeInTheDocument();
  });

  it("redirects PLATFORM_ADMIN away from tenant routes", () => {
    vi.mocked(useAuth).mockReturnValue({ user: user("PLATFORM_ADMIN"), loading: false } as ReturnType<typeof useAuth>);
    renderAt("/dashboard");
    expect(screen.getByText("Platform Page")).toBeInTheDocument();
    expect(screen.queryByText("Dashboard Page")).not.toBeInTheDocument();
  });

  it("redirects to /login when there is no authenticated user", () => {
    vi.mocked(useAuth).mockReturnValue({ user: null, loading: false } as ReturnType<typeof useAuth>);
    renderAt("/dashboard");
    expect(screen.getByText("Login Page")).toBeInTheDocument();
  });

  it("shows a loading state while the session is still resolving", () => {
    vi.mocked(useAuth).mockReturnValue({ user: null, loading: true } as ReturnType<typeof useAuth>);
    renderAt("/dashboard");
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });
});
