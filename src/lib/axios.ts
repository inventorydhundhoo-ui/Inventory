import axios from "axios";

export const api = axios.create({
  // Same-origin by default. Vite proxies this path in development and the
  // production web server/reverse proxy should forward it to Spring Boot.
  baseURL: "http://15.252.23.220:1702",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

// Guards against firing more than one redirect when several requests reject with 401 in
// quick succession (e.g. several parallel queries right after a session expires) —
// without this, each rejected request would separately reassign window.location.href.
let redirectingToLogin = false;
let redirectingToPasswordChange = false;
let authenticatedRole: string | null = null;

export function setAxiosAuthenticatedRole(role: string | null) {
  authenticatedRole = role;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isOnLoginPage = window.location.pathname === "/login";
    const is401 = error.response?.status === 401;
    const handlesAuthenticationFailure =
      error.config?.url === "/auth/me" ||
      error.config?.url === "/auth/login" ||
      error.config?.url === "/auth/partner/change-password";
    const requiresPasswordChange =
      error.response?.status === 403 &&
      error.response?.data?.code === "PASSWORD_CHANGE_REQUIRED" &&
      authenticatedRole === "TRADING_PARTNER";

    if (is401 && !handlesAuthenticationFailure && !isOnLoginPage && !redirectingToLogin) {
      redirectingToLogin = true;
      window.location.href = "/login";
    }

    if (
      requiresPasswordChange &&
      window.location.pathname !== "/partner/change-password" &&
      !redirectingToPasswordChange
    ) {
      redirectingToPasswordChange = true;
      window.location.href = "/partner/change-password";
    }

    return Promise.reject(error);
  }
);
