import { api } from "../lib/axios";
import type {
  TemporaryPasswordRequest,
  TradingPartner,
  TradingPartnerCredentialResponse,
  TradingPartnerPayload,
} from "../types/tradingPartner";

export const tradingPartnerService = {
  getAll: async (): Promise<TradingPartner[]> => {
    const { data } = await api.get<TradingPartner[]>("/trading-partners");
    return data;
  },
  create: async (payload: TradingPartnerPayload): Promise<TradingPartner> => {
    const { data } = await api.post<TradingPartner>("/trading-partners", payload);
    return data;
  },
  update: async (id: string, payload: TradingPartnerPayload): Promise<TradingPartner> => {
    const { data } = await api.put<TradingPartner>(`/trading-partners/${id}`, payload);
    return data;
  },
  toggleStatus: async (id: string): Promise<TradingPartner> => {
    const { data } = await api.patch<TradingPartner>(`/trading-partners/${id}/toggle-status`);
    return data;
  },
  allowAccess: async (
    id: string,
    request: TemporaryPasswordRequest = {}
  ): Promise<TradingPartnerCredentialResponse> => {
    const { data } = await api.post<TradingPartnerCredentialResponse>(
      `/trading-partners/${id}/allow-access`,
      request
    );
    return data;
  },
  resetTemporaryPassword: async (
    id: string,
    request: TemporaryPasswordRequest = {}
  ): Promise<TradingPartnerCredentialResponse> => {
    const { data } = await api.post<TradingPartnerCredentialResponse>(
      `/trading-partners/${id}/reset-password`,
      request
    );
    return data;
  },
  revokeAccess: async (id: string): Promise<TradingPartner> => {
    const { data } = await api.post<TradingPartner>(`/trading-partners/${id}/revoke-access`);
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/trading-partners/${id}`);
  },
};
