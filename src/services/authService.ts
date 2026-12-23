import axios from "axios";
import { api } from "../lib/axios";
import type {
  AuthUser,
  LoginPayload,
  PartnerCheckEmailPayload,
  PartnerCheckEmailResponse,
  PartnerSetupPasswordPayload,
  PartnerChangePasswordPayload,
  PartnerForgotPasswordCheckPayload,
  PartnerForgotPasswordCheckResponse,
  PartnerForgotPasswordResetPayload,
} from "../types/auth";

let currentUserRequest: Promise<AuthUser> | null = null;

export const authService = {
  login: async (payload: LoginPayload): Promise<AuthUser> => {
    try {
      const { data } = await api.post<AuthUser>("/auth/login", payload);
      return data;
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 401) {
        throw error;
      }

      const { data } = await api.post<AuthUser>(
        "/platform/auth/login",
        payload
      );
      return data;
    }
  },

  logout: async (): Promise<void> => {
    await api.post("/auth/logout");
  },

  getCurrentUser: async (): Promise<AuthUser> => {
    if (!currentUserRequest) {
      currentUserRequest = api.get<AuthUser>("/auth/me")
        .then(({ data }) => data)
        .finally(() => { currentUserRequest = null; });
    }
    return currentUserRequest;
  },

  // The backend resolves the globally unique partner identity and trusted tenant mapping.
  checkPartnerEmail: async (payload: PartnerCheckEmailPayload): Promise<PartnerCheckEmailResponse> => {
    const { data } = await api.post<PartnerCheckEmailResponse>("/auth/partner/check-email", payload);
    return data;
  },

  setupPartnerPassword: async (payload: PartnerSetupPasswordPayload): Promise<AuthUser> => {
    const { data } = await api.post<AuthUser>("/auth/partner/setup-password", payload);
    return data;
  },

  changePartnerPassword: async (payload: PartnerChangePasswordPayload): Promise<void> => {
    await api.post("/auth/partner/change-password", payload);
  },

  checkForgotPassword: async (
    payload: PartnerForgotPasswordCheckPayload
  ): Promise<PartnerForgotPasswordCheckResponse> => {
    const { data } = await api.post<PartnerForgotPasswordCheckResponse>(
      "/auth/partner/forgot-password/check",
      payload
    );
    return data;
  },

  resetForgotPassword: async (payload: PartnerForgotPasswordResetPayload): Promise<void> => {
    await api.post("/auth/partner/forgot-password/reset", payload);
  },
};
