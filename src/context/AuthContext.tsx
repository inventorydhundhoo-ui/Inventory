import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { AuthUser, LoginPayload } from "../types/auth";
import { authService } from "../services/authService";
import { useQueryClient } from "@tanstack/react-query";
import { setAxiosAuthenticatedRole } from "../lib/axios";

export interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  completeLogin: (user: AuthUser) => void;
  clearAuthentication: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const sessionRequest = useRef<Promise<AuthUser> | null>(null);
  const sessionReplaced = useRef(false);

  useEffect(() => {
    let mounted = true;
    const shouldRestore = () => mounted && !sessionReplaced.current;
    sessionRequest.current ??= authService.getCurrentUser();
    sessionRequest.current
      .then((currentUser) => {
        if (!shouldRestore()) return;
        setAxiosAuthenticatedRole(currentUser.role);
        setUser(currentUser);
      })
      .catch(() => {
        if (!shouldRestore()) return;
        setAxiosAuthenticatedRole(null);
        setUser(null);
      })
      .finally(() => { if (shouldRestore()) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const finishRestoringSession = () => {
    sessionReplaced.current = true;
    setLoading(false);
  };

  const login = async (payload: LoginPayload) => {
    // Authentication is a hard tenant boundary. Remove both query and mutation
    // state before attempting a new login so an earlier organization's data can
    // never render during the transition, even if the new request fails.
    finishRestoringSession();
    queryClient.clear();
    setAxiosAuthenticatedRole(null);
    setUser(null);
    const loggedInUser = await authService.login(payload);
    setAxiosAuthenticatedRole(loggedInUser.role);
    setUser(loggedInUser);
    return loggedInUser;
  };

  // Used after first-time partner password setup, which authenticates server-side and
  // returns the AuthUser directly (no separate /auth/login round trip needed).
  const completeLogin = (loggedInUser: AuthUser) => {
    finishRestoringSession();
    queryClient.clear();
    setAxiosAuthenticatedRole(loggedInUser.role);
    setUser(loggedInUser);
  };

  const clearAuthentication = () => {
    finishRestoringSession();
    setAxiosAuthenticatedRole(null);
    setUser(null);
    queryClient.clear();
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // The local authentication and cache boundary must close even if the
      // server is temporarily unreachable. The expired server session will be
      // rejected on the next request.
    } finally {
      clearAuthentication();
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, completeLogin, clearAuthentication, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

/** For presentational shells that also render in isolated component tests. */
export function useOptionalAuth() {
  return useContext(AuthContext);
}
