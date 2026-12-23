import { api } from "../lib/axios";

export type OrganizationStatus = "PROVISIONING" | "ACTIVE" | "SUSPENDED" | "PROVISIONING_FAILED" | "DELETING";

export interface PlatformOrganization {
  id: string;
  name: string;
  slug: string;
  status: OrganizationStatus;
  provisioningStep?: string | null;
  provisioningFailureReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationPage {
  organizations: PlatformOrganization[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface CreateOrganizationPayload {
  organizationName: string;
  organizationSlug?: string;
  initialAdminName: string;
  initialAdminUsername: string;
  initialAdminEmail: string;
  initialAdminTemporaryPassword: string;
}

export const platformOrganizationService = {
  list: async (page = 0): Promise<OrganizationPage> =>
    (await api.get<OrganizationPage>("/platform/organizations", { params: { page } })).data,
  create: async (payload: CreateOrganizationPayload): Promise<PlatformOrganization> =>
    (await api.post<PlatformOrganization>("/platform/organizations", payload)).data,
  suspend: async (id: string): Promise<PlatformOrganization> =>
    (await api.post<PlatformOrganization>(`/platform/organizations/${id}/suspend`)).data,
  reactivate: async (id: string): Promise<PlatformOrganization> =>
    (await api.post<PlatformOrganization>(`/platform/organizations/${id}/reactivate`)).data,
  retry: async (id: string): Promise<PlatformOrganization> =>
    (await api.post<PlatformOrganization>(`/platform/organizations/${id}/retry-provisioning`)).data,
  delete: async (id: string, slug: string): Promise<void> => {
    await api.delete(`/platform/organizations/${id}`, { data: { slug } });
  },
};
