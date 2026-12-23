import { describe, expect, it, vi } from "vitest";
import { api } from "../lib/axios";
import { authService } from "./authService";
import type { AuthUser } from "../types/auth";

vi.mock("../lib/axios", () => ({
  api: { get: vi.fn(), post: vi.fn() },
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

describe("authService.login", () => {
  it("submits only usernameOrEmail and password", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: authUser() });
    await authService.login({ usernameOrEmail: "admin", password: "secret" });
    expect(api.post).toHaveBeenCalledWith("/auth/login", {
      usernameOrEmail: "admin",
      password: "secret",
    });
  });

  it("resolves with the organization identity from the response", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: authUser() });
    const result = await authService.login({ usernameOrEmail: "admin", password: "secret" });
    expect(result.organizationId).toBe("org1");
    expect(result.organizationSlug).toBe("acme");
    expect(result.organizationName).toBe("Acme Inc");
  });
});

describe("authService trading partner flows", () => {
  it("checks a partner email without organizationSlug", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { stage: "EXISTING_ACCOUNT" } });
    await authService.checkPartnerEmail({ email: "partner@example.com" });
    expect(api.post).toHaveBeenCalledWith("/auth/partner/check-email", {
      email: "partner@example.com",
    });
  });

  it("sets up a first-time partner password without organizationSlug", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: authUser({ role: "TRADING_PARTNER" }) });
    await authService.setupPartnerPassword({
      email: "partner@example.com",
      password: "newpass123",
      confirmPassword: "newpass123",
    });
    expect(api.post).toHaveBeenCalledWith("/auth/partner/setup-password", {
      email: "partner@example.com",
      password: "newpass123",
      confirmPassword: "newpass123",
    });
  });

  it("checks forgot-password eligibility without organizationSlug", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { stage: "NOT_ELIGIBLE" } });
    await authService.checkForgotPassword({ email: "partner@example.com" });
    expect(api.post).toHaveBeenCalledWith("/auth/partner/forgot-password/check", {
      email: "partner@example.com",
    });
  });

  it("resets a forgotten password without organizationSlug", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: undefined });
    await authService.resetForgotPassword({
      email: "partner@example.com",
      newPassword: "newpass123",
      confirmPassword: "newpass123",
    });
    expect(api.post).toHaveBeenCalledWith("/auth/partner/forgot-password/reset", {
      email: "partner@example.com",
      newPassword: "newpass123",
      confirmPassword: "newpass123",
    });
  });
});

describe("authService.getCurrentUser", () => {
  it("requests /auth/me and returns the organization identity", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: authUser() });
    const result = await authService.getCurrentUser();
    expect(api.get).toHaveBeenCalledWith("/auth/me");
    expect(result.organizationName).toBe("Acme Inc");
  });
});
