import { apiClient, getApiErrorMessage } from '@/services/auth.service';

export type ClientPortalServiceType = 'ROOFING' | 'HVAC' | 'BOTH';

export interface ClientPortalOverview {
  client: {
    id: string;
    name: string;
    address: string | null;
    services: ClientPortalServiceType;
    createdAt: string;
  };
  statistics: {
    buildingCount: number;
    roofingBuildingCount: number;
    openLeakCount: number;
    inProgressLeakCount: number;
    roofingPmCount: number;
    inProgressRoofingPmCount: number;
  };
  lastUpdate: {
    reference: string;
    type: 'Leak' | 'Roofing PM';
    updatedAt: string;
  } | null;
}

export const clientPortalApi = {
  async getOverview(): Promise<ClientPortalOverview> {
    const response = await apiClient.get<ClientPortalOverview>('/client-portal/overview');
    return response.data;
  },
};

export { getApiErrorMessage };
