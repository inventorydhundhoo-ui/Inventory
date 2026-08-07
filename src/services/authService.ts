import { api } from "../lib/axios";
import type { AuthUser, LoginPayload } from "../types/auth";

export const authService = {
  login: async (payload: LoginPayload): Promise<AuthUser> => {
    const { data } = await api.post<AuthUser>("/auth/login", payload);
    return data;
  },

  logout: async (): Promise<void> => {
    await api.post("/auth/logout");
  },

  getCurrentUser: async (): Promise<AuthUser> => {
    const { data } = await api.get<AuthUser>("/auth/me");
    return data;
  },
};