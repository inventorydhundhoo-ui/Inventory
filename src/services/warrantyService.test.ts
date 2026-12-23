import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WarrantyMonitorFilters } from "../types/warranty";

vi.mock("../lib/axios", () => ({ api: { get: vi.fn(), post: vi.fn() } }));

import { api } from "../lib/axios";
import { warrantyService } from "./warrantyService";

describe("warrantyService.exportMonitor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: new Blob(["x"]) });
    window.URL.createObjectURL = vi.fn(() => "blob:test");
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  it("sends the same filters as the screen, including dhundhooLiabilityOnly", async () => {
    const filters: WarrantyMonitorFilters = {
      warrantyType: "CUSTOMER",
      supplierMissing: false,
      customerTermNotConfigured: false,
      dhundhooLiabilityOnly: true,
      fromDate: "2026-10-01",
      toDate: "2026-10-31",
      minDuration: 6,
    };
    await warrantyService.exportMonitor(filters);

    const params = vi.mocked(api.get).mock.calls[0][1]?.params;
    expect(params).toMatchObject({
      warrantyType: "CUSTOMER",
      supplierMissing: false,
      customerTermNotConfigured: false,
      dhundhooLiabilityOnly: true,
      fromDate: "2026-10-01",
      toDate: "2026-10-31",
      minDuration: 6,
    });
  });

  it("keeps dhundhooLiabilityOnly false when it is not requested", async () => {
    await warrantyService.exportMonitor({});
    expect(vi.mocked(api.get).mock.calls[0][1]?.params).toMatchObject({ dhundhooLiabilityOnly: false });
  });
});