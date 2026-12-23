import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatDate, parseDateOnly } from "./formatters";

// The frontend tsconfig has no Node typings, so read `process` through globalThis.
const nodeEnv = (globalThis as unknown as {
  process: { env: Record<string, string | undefined> };
}).process.env;

describe("date-only handling", () => {
  const originalTz = nodeEnv.TZ;
  beforeAll(() => { nodeEnv.TZ = "America/Los_Angeles"; });
  afterAll(() => {
    if (originalTz === undefined) delete nodeEnv.TZ; else nodeEnv.TZ = originalTz;
  });

  it("formats a LocalDate string without shifting it a day", () => {
    expect(formatDate("2027-11-02")).toBe("02/11/2027");
    expect(formatDate("2026-12-02")).toBe("02/12/2026");
  });

  it("parseDateOnly returns a local calendar date", () => {
    const d = parseDateOnly("2027-11-02");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2027, 10, 2]);
  });

  it("still formats LocalDateTime strings", () => {
    expect(formatDate("2026-08-14T00:00:00")).toBe("14/08/2026");
  });
});