import { describe, expect, it, vi } from "vitest";
import { api } from "../lib/axios";
import { purchaseReturnService } from "./purchaseReturnService";

vi.mock("../lib/axios", () => ({
  api: { post: vi.fn(), get: vi.fn(), patch: vi.fn() },
}));

describe("purchaseReturnService.revert", () => {
  it("sends a POST to the correct revert endpoint", async () => {
    vi.mocked(api.post).mockResolvedValue({ status: 204, data: undefined });
    await purchaseReturnService.revert("batch-1", "event-1");
    expect(api.post).toHaveBeenCalledWith("/purchase-returns/batch-1/events/event-1/revert");
  });

  it("resolves void for a 204 response with no body", async () => {
    vi.mocked(api.post).mockResolvedValue({ status: 204, data: undefined });
    const result = await purchaseReturnService.revert("batch-1", "event-1");
    expect(result).toBeUndefined();
  });

  it("does not require response.data to resolve successfully", async () => {
    // Simulates exactly what a 204 No Content response looks like: no `data` key read at all.
    vi.mocked(api.post).mockResolvedValue({ status: 204 });
    await expect(purchaseReturnService.revert("batch-1", "event-1")).resolves.toBeUndefined();
  });
});