import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";
import { authService } from "../services/authService";
import type { AuthUser } from "../types/auth";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("../services/authService", () => ({
  authService: {
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
  },
}));

function authUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: "u1",
    username: "admin",
    email: "admin@example.com",
    fullName: "Admin User",
    role: "ADMIN",
    mustChangePassword: false,
    tradingPartnerId: null,
    organizationId: "org1",
    organizationSlug: "acme",
    organizationName: "Acme Inc",
    ...overrides,
  };
}

function Probe() {
  const { user, loading, login, logout } = useAuth();
  if (loading) return <div>loading</div>;
  return (
    <div>
      <div data-testid="org-name">{user?.organizationName ?? "none"}</div>
      <button onClick={logout}>Logout</button>
      <button onClick={() => login({ usernameOrEmail: "admin", password: "password" })}>Login B</button>
    </div>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => vi.clearAllMocks());

  function renderProvider(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
    return {
      client,
      ...render(
        <QueryClientProvider client={client}>
          <AuthProvider><Probe /></AuthProvider>
        </QueryClientProvider>
      ),
    };
  }

  it("requests /auth/me exactly once on initial mount and stores organization identity", async () => {
    vi.mocked(authService.getCurrentUser).mockResolvedValue(authUser());
    renderProvider();

    await screen.findByTestId("org-name");
    expect(screen.getByTestId("org-name")).toHaveTextContent("Acme Inc");
    expect(authService.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("deduplicates startup session restoration and ignores its response after login", async () => {
    let completeRestore: (value: AuthUser) => void = () => {};
    vi.mocked(authService.getCurrentUser).mockReturnValue(new Promise((resolve) => { completeRestore = resolve; }));
    vi.mocked(authService.login).mockResolvedValue(authUser({ organizationName: "New organization" }));

    function LoginProbe() {
      const { user, login } = useAuth();
      return <div>
        <button onClick={() => void login({ usernameOrEmail: "admin", password: "password" })}>Sign in</button>
        <span>{user?.organizationName}</span>
      </div>;
    }

    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <AuthProvider><LoginProbe /></AuthProvider>
        </QueryClientProvider>
      </StrictMode>,
    );
    expect(authService.getCurrentUser).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByText("New organization");
    await act(async () => { completeRestore(authUser({ organizationName: "Prior session" })); });
    expect(screen.getByText("New organization")).toBeInTheDocument();
  });

  it("clears user state deterministically on logout", async () => {
    vi.mocked(authService.getCurrentUser).mockResolvedValue(authUser());
    vi.mocked(authService.logout).mockResolvedValue(undefined);
    renderProvider();

    await screen.findByText("Acme Inc");
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => expect(screen.getByTestId("org-name")).toHaveTextContent("none"));
    expect(authService.logout).toHaveBeenCalledTimes(1);
  });

  it("clears tenant cache even when the logout request fails", async () => {
    vi.mocked(authService.getCurrentUser).mockResolvedValue(authUser());
    vi.mocked(authService.logout).mockRejectedValue(new Error("network"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["inventory"], { organization: "A" });
    renderProvider(client);

    await screen.findByText("Acme Inc");
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => expect(screen.getByTestId("org-name")).toHaveTextContent("none"));
    expect(client.getQueryData(["inventory"])).toBeUndefined();
  });

  it("removes organization A cache before logging into organization B", async () => {
    vi.mocked(authService.getCurrentUser).mockResolvedValue(authUser());
    vi.mocked(authService.login).mockResolvedValue(authUser({ organizationId: "org2", organizationSlug: "beta", organizationName: "Beta Inc" }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const rendered = renderProvider(client);
    await screen.findByText("Acme Inc");
    client.setQueryData(["dashboard"], { organization: "A" });

    fireEvent.click(screen.getByRole("button", { name: "Login B" }));

    await screen.findByText("Beta Inc");
    expect(rendered.client.getQueryData(["dashboard"])).toBeUndefined();
  });

  it("does not surface an authenticated user when /auth/me rejects (e.g. 401)", async () => {
    vi.mocked(authService.getCurrentUser).mockRejectedValue(new Error("401"));
    renderProvider();

    await screen.findByTestId("org-name");
    expect(screen.getByTestId("org-name")).toHaveTextContent("none");
  });
});
