import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { authService } from "../../services/authService";

const clearAuthentication = vi.fn();
const navigate = vi.fn();

vi.mock("../../context/AuthContext", () => ({
  useAuth: () => ({ clearAuthentication }),
}));
vi.mock("../../services/authService", () => ({
  authService: { changePartnerPassword: vi.fn() },
}));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => navigate };
});

describe("ChangePasswordModal", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the 12-character full policy and no reapproval message", () => {
    render(<MemoryRouter><ChangePasswordModal onClose={vi.fn()} /></MemoryRouter>);
    expect(screen.getByText(/At least 12 characters/)).toBeInTheDocument();
    expect(screen.getByText(/access remains allowed/i)).toBeInTheDocument();
    expect(screen.queryByText(/pending Admin approval/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText("New Password")).toHaveAttribute("minlength", "12");
  });

  it("ends local auth without sending a second logout after success", async () => {
    vi.mocked(authService.changePartnerPassword).mockResolvedValue(undefined);
    render(<MemoryRouter><ChangePasswordModal onClose={vi.fn()} /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Current Password"), { target: { value: "CurrentTemp#123" } });
    fireEvent.change(screen.getByLabelText("New Password"), { target: { value: "NewPassword#123" } });
    fireEvent.change(screen.getByLabelText("Confirm New Password"), { target: { value: "NewPassword#123" } });
    fireEvent.click(screen.getByRole("button", { name: "Change Password" }));

    await waitFor(() => expect(authService.changePartnerPassword).toHaveBeenCalledTimes(1));
    expect(clearAuthentication).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
