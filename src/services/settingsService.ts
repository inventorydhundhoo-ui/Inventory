import { api } from "../lib/axios";

export interface CompanySettings {
  id: string;
  companyName: string;
  address: string | null;
  contactNumber: string | null;
  email: string | null;
  gstNumber: string | null;
  dateFormat: string;
  defaultWarrantyMonths: number;
  lowStockThreshold: number;
  defaultExportFormat: string;
}

export const settingsService = {
  get: async (): Promise<CompanySettings> => (await api.get("/settings")).data,
  update: async (payload: Partial<CompanySettings>): Promise<CompanySettings> =>
    (await api.put("/settings", payload)).data,
};