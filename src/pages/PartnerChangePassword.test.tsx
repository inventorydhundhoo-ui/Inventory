import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PartnerChangePassword from "./PartnerChangePassword";
import { authService } from "../services/authService";

const clearAuthentication = vi.fn();
const navigate = vi.fn();

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { fullName: "Customer One" }, clearAuthentication }),
}));
vi.mock("../services/authService", () => ({
  authService: { changePartnerPassword: vi.fn() },
}));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => navigate };
});

function renderPage() {
  return render(<MemoryRouter><PartnerChangePassword /></MemoryRouter>);
}

function fill(current: string, next: string, confirmation = next) {
  fireEvent.change(screen.getByLabelText("Current Temporary Password"), { target: { value: current } });
  fireEvent.change(screen.getByLabelText("New Password"), { target: { value: next } });
  fireEvent.change(screen.getByLabelText("Confirm New Password"), { target: { value: confirmation } });
}

describe("PartnerChangePassword", () => {
  beforeEach(() => vi.clearAllMocks());

  it("validates the full password policy without sending a request", () => {
    renderPage();
    fill("Temporary#123", "too-weak");
    fireEvent.click(screen.getByRole("button", { name: "Change Password" }));
    expect(screen.getByRole("alert")).toHaveTextContent("At least 12 characters");
    expect(authService.changePartnerPassword).not.toHaveBeenCalled();
  });

  it("rejects confirmation mismatch", () => {
    renderPage();
    fill("Temporary#123", "NewPassword#123", "DifferentPass#123");
    fireEvent.click(screen.getByRole("button", { name: "Change Password" }));
    expect(screen.getByRole("alert")).toHaveTextContent("New passwords do not match");
    expect(authService.changePartnerPassword).not.toHaveBeenCalled();
  });

  it("submits once, clears local auth/caches, and redirects once after server logout", async () => {
    vi.mocked(authService.changePartnerPassword).mockResolvedValue(undefined);
    renderPage();
    fill("Temporary#123", "NewPassword#123");
    const submit = screen.getByRole("button", { name: "Change Password" });
    fireEvent.click(submit);
    fireEvent.click(submit);

    await waitFor(() => expect(authService.changePartnerPassword).toHaveBeenCalledTimes(1));
    expect(authService.changePartnerPassword).toHaveBeenCalledWith({
      currentPassword: "Temporary#123",
      newPassword: "NewPassword#123",
      confirmNewPassword: "NewPassword#123",
    });
    await waitFor(() => expect(clearAuthentication).toHaveBeenCalledTimes(1));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/login", {
      replace: true,
      state: { message: "Password changed successfully. Sign in using your new password." },
    });
  });

  it("shows the backend wrong-password error without clearing authentication", async () => {
    vi.mocked(authService.changePartnerPassword).mockRejectedValue({
      isAxiosError: true,
      response: { data: { error: "Current password is incorrect" } },
    });
    renderPage();
    fill("WrongTemp#123", "NewPassword#123");
    fireEvent.click(screen.getByRole("button", { name: "Change Password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Current password is incorrect");
    expect(clearAuthentication).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});
