import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Login from "./Login";

const mockLogin = vi.fn();
const mockLogout = vi.fn();
const mockNavigate = vi.fn();

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ login: mockLogin, logout: mockLogout }),
}));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => mockNavigate };
});

function renderLogin() { return render(<MemoryRouter><Login /></MemoryRouter>); }
function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText("Username or Email"), { target: { value: " admin " } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
  fireEvent.click(screen.getByRole("button", { name: "Login" }));
}

describe("Login", () => {
  beforeEach(() => { vi.clearAllMocks(); mockLogout.mockResolvedValue(undefined); });

  it("contains no Organization field and submits only identity and password", async () => {
    mockLogin.mockResolvedValue({ role: "ADMIN" });
    renderLogin();
    expect(screen.queryByLabelText("Organization")).not.toBeInTheDocument();
    fillAndSubmit();
    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith({ usernameOrEmail: "admin", password: "secret" }));
  });

  it.each([
    ["PLATFORM_ADMIN", "/platform/organizations"],
    ["ADMIN", "/dashboard"],
    ["TRADING_PARTNER", "/partner"],
  ])("redirects %s once to %s", async (role, destination) => {
    mockLogin.mockResolvedValue({ role, mustChangePassword: false });
    renderLogin();
    fillAndSubmit();
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith(destination, { replace: true }));
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  it("redirects a partner with a temporary credential to mandatory password change", async () => {
    mockLogin.mockResolvedValue({ role: "TRADING_PARTNER", mustChangePassword: true });
    renderLogin();
    fillAndSubmit();
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith(
      "/partner/change-password",
      { replace: true }
    ));
    expect(mockLogin).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  it("fails closed and logs out an unsupported role", async () => {
    mockLogin.mockResolvedValue({ role: "UNKNOWN" });
    renderLogin();
    fillAndSubmit();
    expect(await screen.findByText("This account role is not supported.")).toBeInTheDocument();
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("uses a generic invalid-credential message", async () => {
    mockLogin.mockRejectedValue(new Error("account not found"));
    renderLogin();
    fillAndSubmit();
    expect(await screen.findByText("Invalid username/email or password")).toBeInTheDocument();
  });
});
