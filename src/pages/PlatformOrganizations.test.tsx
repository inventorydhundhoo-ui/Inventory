import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PlatformOrganizations from "./PlatformOrganizations";
import { platformOrganizationService, type PlatformOrganization } from "../services/platformOrganizationService";

vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ logout: vi.fn() }) }));
vi.mock("../services/platformOrganizationService", () => ({
  platformOrganizationService: {
    list: vi.fn(), create: vi.fn(), suspend: vi.fn(), reactivate: vi.fn(), retry: vi.fn(), delete: vi.fn(),
  },
}));

function renderPage() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><PlatformOrganizations /></MemoryRouter></QueryClientProvider>);
}

const acme: PlatformOrganization = {
  id: "acme-id", name: "Acme", slug: "acme", status: "ACTIVE", createdAt: "", updatedAt: "",
};
const other: PlatformOrganization = { ...acme, id: "other-id", name: "Other", slug: "other" };

function pageWith(...organizations: PlatformOrganization[]) {
  return { organizations, page: 0, size: 20, totalElements: organizations.length, totalPages: 1 };
}

describe("PlatformOrganizations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(platformOrganizationService.list).mockResolvedValue({ organizations: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
  });

  it("renders a responsive organization creation and lifecycle workspace without database names", async () => {
    const { container } = renderPage();
    expect(await screen.findByRole("heading", { name: "Create organization" })).toBeInTheDocument();
    expect(screen.getByLabelText("Initial admin username")).toBeInTheDocument();
    expect(screen.queryByText(/databaseName/i)).not.toBeInTheDocument();
    expect(container.querySelector(".md\\:grid-cols-2")).toBeInTheDocument();
  });

  it.each([
    ["USERNAME_NOT_AVAILABLE", "Username is not available"],
    ["EMAIL_ALREADY_REGISTERED", "Email is already registered"],
    [undefined, "Use a stronger password"],
  ])("shows account-creation error %s", async (code, message) => {
    vi.mocked(platformOrganizationService.create).mockRejectedValue({
      isAxiosError: true,
      response: { data: { code, error: message } },
      toJSON: () => ({}),
    });
    renderPage();
    await screen.findByRole("heading", { name: "Create organization" });
    fireEvent.change(screen.getByLabelText("Organization name"), { target: { value: "Acme" } });
    fireEvent.change(screen.getByLabelText("Initial admin name"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText("Initial admin username"), { target: { value: "ada" } });
    fireEvent.change(screen.getByLabelText("Initial admin email"), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText("Temporary password"), { target: { value: "Strong1!Password" } });
    fireEvent.click(screen.getByRole("button", { name: "Create organization" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(message));
  });

  it("requires the selected organization's exact slug and removes only that organization from the list", async () => {
    vi.mocked(platformOrganizationService.list)
      .mockResolvedValueOnce(pageWith(acme, other))
      .mockResolvedValue(pageWith(other));
    vi.mocked(platformOrganizationService.delete).mockResolvedValue(undefined);
    renderPage();

    const card = (await screen.findByRole("heading", { name: "Acme" })).closest("article")!;
    fireEvent.click(within(card).getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Acme?" });
    const input = within(dialog).getByRole("textbox");
    const submit = within(dialog).getByRole("button", { name: "Permanently delete" });
    expect(submit).toBeDisabled();
    fireEvent.change(input, { target: { value: "other" } });
    expect(submit).toBeDisabled();
    fireEvent.change(input, { target: { value: "acme" } });
    fireEvent.click(submit);

    await waitFor(() => expect(platformOrganizationService.delete).toHaveBeenCalledWith("acme-id", "acme"));
    expect(platformOrganizationService.delete).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Acme" })).not.toBeInTheDocument());
    expect(screen.getByRole("heading", { name: "Other" })).toBeInTheDocument();
  });

  it("can cancel and can retry an interrupted cleanup", async () => {
    vi.mocked(platformOrganizationService.list).mockResolvedValue(pageWith({ ...acme, status: "DELETING" }));
    vi.mocked(platformOrganizationService.delete).mockRejectedValueOnce({
      isAxiosError: true, response: { data: { error: "Retry permanent deletion to finish cleanup." } },
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Retry deletion" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(platformOrganizationService.delete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Retry deletion" }));
    fireEvent.change(within(screen.getByRole("dialog")).getByRole("textbox"), { target: { value: "acme" } });
    fireEvent.click(screen.getByRole("button", { name: "Permanently delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Retry permanent deletion");
    expect(screen.getByRole("button", { name: "Permanently delete" })).toBeEnabled();
  });

  it("opens organizations beyond the first page", async () => {
    vi.mocked(platformOrganizationService.list).mockImplementation(async (page = 0) => ({
      ...pageWith(page === 0 ? acme : other), page, totalElements: 21, totalPages: 2,
    }));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Next" }));
    const secondPageCard = (await screen.findByRole("heading", { name: "Other" })).closest("article")!;
    fireEvent.click(within(secondPageCard).getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("dialog", { name: "Delete Other?" })).toBeInTheDocument();
  });
});
