import { describe, expect, it, vi } from "vitest";
import { api } from "../lib/axios";
import { salesReturnService } from "./salesReturnService";

vi.mock("../lib/axios", () => ({
  api: { post: vi.fn(), get: vi.fn(), patch: vi.fn() },
}));

describe("salesReturnService.revert", () => {
  it("sends a POST to the correct revert endpoint", async () => {
    vi.mocked(api.post).mockResolvedValue({ status: 204, data: undefined });
    await salesReturnService.revert("batch-2", "event-2");
    expect(api.post).toHaveBeenCalledWith("/sales-returns/batch-2/events/event-2/revert");
  });

  it("resolves void for a 204 response with no body", async () => {
    vi.mocked(api.post).mockResolvedValue({ status: 204, data: undefined });
    const result = await salesReturnService.revert("batch-2", "event-2");
    expect(result).toBeUndefined();
  });

  it("does not require response.data to resolve successfully", async () => {
    vi.mocked(api.post).mockResolvedValue({ status: 204 });
    await expect(salesReturnService.revert("batch-2", "event-2")).resolves.toBeUndefined();
  });
});