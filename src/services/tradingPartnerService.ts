import { api } from "../lib/axios";
import type { TradingPartner, TradingPartnerPayload } from "../types/tradingPartner";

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
  remove: async (id: string): Promise<void> => {
    await api.delete(`/trading-partners/${id}`);
  },
};