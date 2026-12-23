import { api } from "../lib/axios";

export interface PartnerPortalSettings {
  greetingMessage: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  supportAddress: string | null;
}

export const partnerPortalSettingsService = {
  get: async (): Promise<PartnerPortalSettings> =>
    (await api.get("/partner/portal-settings")).data,
};