import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../lib/axios";
import { tradingPartnerService } from "./tradingPartnerService";

vi.mock("../lib/axios", () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe("tradingPartnerService credential operations", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sends an empty body for backend-generated Allow Access", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { username: "login", temporaryPassword: "secret" } });
    await tradingPartnerService.allowAccess("tp-1");
    expect(api.post).toHaveBeenCalledWith("/trading-partners/tp-1/allow-access", {});
  });

  it("sends the manual password to Allow Access", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} });
    await tradingPartnerService.allowAccess("tp-1", { temporaryPassword: "StrongTemp#123" });
    expect(api.post).toHaveBeenCalledWith(
      "/trading-partners/tp-1/allow-access",
      { temporaryPassword: "StrongTemp#123" }
    );
  });

  it("uses the reset-password endpoint without a generation endpoint", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} });
    await tradingPartnerService.resetTemporaryPassword("tp-1", {});
    expect(api.post).toHaveBeenCalledWith("/trading-partners/tp-1/reset-password", {});
  });
});
