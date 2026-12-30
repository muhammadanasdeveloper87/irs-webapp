import { apiClient, getApiErrorMessage } from '@/services/auth.service';

export type ClientServiceType = 'ROOFING' | 'HVAC' | 'BOTH';
export type ClientPortalStatus = 'ACTIVE' | 'INVITED' | 'NOT_SETUP';

export interface ClientBuildingSummary {
  id: string;
  name: string;
  address: string | null;
  type: 'ROOFING' | 'HVAC' | 'BOTH';
}

export interface ClientRecord {
  id: string;
  name: string;
  address: string | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  services: ClientServiceType;
  portalStatus: ClientPortalStatus;
  custodianUsername?: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  buildingCount: number;
  buildings?: ClientBuildingSummary[];
}

export interface ClientFormValues {
  name: string;
  contactName: string;
  address: string;
  phone: string;
  email: string;
  services: ClientServiceType;
  portalStatus: ClientPortalStatus;
  custodianUsername: string;
  custodianPassword: string;
}

export interface ClientListQuery {
  search?: string;
  status?: 'active' | 'archived' | 'all';
  services?: ClientServiceType | '';
  portalStatus?: ClientPortalStatus | '';
  page?: number;
  limit?: number;
}

export interface ClientListResponse {
  data: ClientRecord[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export const clientsApi = {
  async list(query: ClientListQuery = {}): Promise<ClientListResponse> {
    const response = await apiClient.get<ClientListResponse>('/clients', { params: query });
    return response.data;
  },
  async get(id: string): Promise<ClientRecord> {
    const response = await apiClient.get<ClientRecord>(`/clients/${encodeURIComponent(id)}`);
    return response.data;
  },
  async create(values: ClientFormValues): Promise<ClientRecord> {
    // Client creation also creates the linked Custodian account and sends the
    // password-setup email, so allow more than the global 10-second API timeout.
    const response = await apiClient.post<ClientRecord>('/clients', values, {
      timeout: 60_000,
    });
    return response.data;
  },
  async update(id: string, values: ClientFormValues): Promise<ClientRecord> {
    const response = await apiClient.patch<ClientRecord>(`/clients/${encodeURIComponent(id)}`, values);
    return response.data;
  },
  async sendResetLink(
    id: string,
  ): Promise<{ sent: boolean; message: string }> {
    const response = await apiClient.post<{
      sent: boolean;
      message: string;
    }>(
      `/clients/${encodeURIComponent(id)}/send-reset-link`,
      undefined,
      { timeout: 60_000 }, // Sending the email can take more than 10 seconds
    );

    return response.data;
  },
  async archive(id: string): Promise<void> {
    await apiClient.patch(`/clients/${encodeURIComponent(id)}/archive`);
  },
  async restore(id: string): Promise<void> {
    await apiClient.patch(`/clients/${encodeURIComponent(id)}/restore`);
  },
};

export { getApiErrorMessage };
