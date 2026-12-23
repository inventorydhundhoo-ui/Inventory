import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("axios response interceptor", () => {
  const originalLocation = window.location;

  beforeEach(() => {
    vi.resetModules();
    // @ts-expect-error - jsdom location is reassignable for this test only
    delete window.location;
    // @ts-expect-error - minimal stub, only pathname/href are read by the interceptor
    window.location = { ...originalLocation, pathname: "/dashboard", href: "" };
  });

  afterEach(() => {
    // @ts-expect-error - restoring the real jsdom location
    window.location = originalLocation;
  });

  it("redirects to /login on a 401 response", async () => {
    const { api } = await import("./axios");
    const rejectionHandler = (api.interceptors.response as unknown as {
      handlers: Array<{ rejected: (error: unknown) => Promise<unknown> }>;
    }).handlers[0].rejected;

    await rejectionHandler({ response: { status: 401 } }).catch(() => {});
    expect(window.location.href).toBe("/login");
  });

  it("redirects only once when several requests reject with 401 in quick succession", async () => {
    const { api } = await import("./axios");
    const rejectionHandler = (api.interceptors.response as unknown as {
      handlers: Array<{ rejected: (error: unknown) => Promise<unknown> }>;
    }).handlers[0].rejected;

    await Promise.allSettled([
      rejectionHandler({ response: { status: 401 } }),
      rejectionHandler({ response: { status: 401 } }),
      rejectionHandler({ response: { status: 401 } }),
    ]);

    expect(window.location.href).toBe("/login");
  });

  it("does not redirect when already on the login page", async () => {
    window.location.pathname = "/login";
    const { api } = await import("./axios");
    const rejectionHandler = (api.interceptors.response as unknown as {
      handlers: Array<{ rejected: (error: unknown) => Promise<unknown> }>;
    }).handlers[0].rejected;

    await rejectionHandler({ response: { status: 401 } }).catch(() => {});
    expect(window.location.href).toBe("");
  });

  it("redirects a partner once only for PASSWORD_CHANGE_REQUIRED", async () => {
    const { api, setAxiosAuthenticatedRole } = await import("./axios");
    setAxiosAuthenticatedRole("TRADING_PARTNER");
    const rejectionHandler = (api.interceptors.response as unknown as {
      handlers: Array<{ rejected: (error: unknown) => Promise<unknown> }>;
    }).handlers[0].rejected;
    const error = { response: { status: 403, data: { code: "PASSWORD_CHANGE_REQUIRED" } } };

    await Promise.allSettled([rejectionHandler(error), rejectionHandler(error)]);
    expect(window.location.href).toBe("/partner/change-password");
  });

  it("does not redirect Admins or unrelated 403 responses", async () => {
    const { api, setAxiosAuthenticatedRole } = await import("./axios");
    setAxiosAuthenticatedRole("ADMIN");
    const rejectionHandler = (api.interceptors.response as unknown as {
      handlers: Array<{ rejected: (error: unknown) => Promise<unknown> }>;
    }).handlers[0].rejected;

    await rejectionHandler({ response: { status: 403, data: { code: "PASSWORD_CHANGE_REQUIRED" } } }).catch(() => {});
    await rejectionHandler({ response: { status: 403, data: { code: "OTHER" } } }).catch(() => {});
    expect(window.location.href).toBe("");
  });
});
