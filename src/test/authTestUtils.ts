import type { AuthContextType } from "../context/AuthContext";

export function authContextValue(overrides: Partial<AuthContextType> = {}): AuthContextType {
  return {
    user: null,
    loading: false,
    login: async () => { throw new Error("Unexpected login call in test"); },
    completeLogin: () => undefined,
    clearAuthentication: () => undefined,
    logout: async () => undefined,
    ...overrides,
  };
}
