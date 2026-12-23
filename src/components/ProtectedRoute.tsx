import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../context/AuthContext";

// Every real tenant role this frontend recognizes, each mapped to its own home route.
// Anything outside this set (e.g. a stray PLATFORM_ADMIN identity — which never
// legitimately reaches this app; Platform Admin authenticates through an entirely
// separate flow/API, see AuthController vs PlatformAuthController) is unrecognized and
// is sent to /login rather than guessed into an Admin or Partner business route.
function roleHome(user: { role: string; mustChangePassword: boolean }): string {
  if (user.role === "TRADING_PARTNER" && user.mustChangePassword) {
    return "/partner/change-password";
  }
  const routes: Record<string, string> = {
  PLATFORM_ADMIN: "/platform/organizations",
  ADMIN: "/dashboard",
  TRADING_PARTNER: "/partner",
  };
  return routes[user.role] ?? "/login";
}

// Defaults to "ADMIN" so every existing <ProtectedRoute> usage (which passes no role prop)
// automatically becomes Admin-only — this is what keeps a Trading Partner session out of
// every existing Admin page without having to touch each route in App.tsx (spec §15).
export function ProtectedRoute({ children, role = "ADMIN" }: { children: ReactNode; role?: string }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="p-8 text-center">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) {
    const fallback = roleHome(user);
    return <Navigate to={fallback} replace />;
  }

  if (user.role === "TRADING_PARTNER") {
    const isChangeRoute = location.pathname === "/partner/change-password";
    if (user.mustChangePassword && !isChangeRoute) {
      return <Navigate to="/partner/change-password" replace />;
    }
    if (!user.mustChangePassword && isChangeRoute) {
      return <Navigate to="/partner" replace />;
    }
  }

  return <>{children}</>;
}
