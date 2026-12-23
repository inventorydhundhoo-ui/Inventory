import { api } from "../lib/axios";

export interface CompanySettings {
  id: string;
  companyName: string;
  address: string | null;
  contactNumber: string | null;
  email: string | null;
  gstNumber: string | null;
  dateFormat: string;
  defaultExportFormat: string;
  partnerGreetingMessage: string | null;
  partnerSupportEmail: string | null;
  partnerSupportPhone: string | null;
  partnerSupportAddress: string | null;
  returnRevertTimelineDays: number;
}

export const settingsService = {
  get: async (): Promise<CompanySettings> => (await api.get("/settings")).data,
  update: async (payload: Partial<CompanySettings>): Promise<CompanySettings> =>
    (await api.put("/settings", payload)).data,
};
