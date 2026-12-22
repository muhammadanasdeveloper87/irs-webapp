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

export type ClientLeakStatus =
  | 'New'
  | 'In Progress'
  | 'Needs Approval'
  | 'Completed';

export interface ClientLeakPhoto {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  url?: string | null;
}

export interface ClientLeakRecord {
  id: string;
  reference: string;
  status: ClientLeakStatus;
  building: {
    id: string;
    name: string;
    address: string | null;
  } | null;
  section: {
    id: string;
    name: string;
  } | null;
  reporter: {
    name: string;
    role: string;
  };
  crewLabel: string;
  description: string;
  severity: string | null;
  photos: ClientLeakPhoto[];
  reportedAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface ClientLeakListQuery {
  search?: string;
  status?: ClientLeakStatus;
  buildingId?: string;
  page?: number;
  limit?: number;
}

export interface ClientLeakListResponse {
  data: ClientLeakRecord[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export type ClientRoofingPmStatus = ClientLeakStatus;

export interface ClientRoofingPmPhoto {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  /** Browser-created object URL for the protected image response. */
  url?: string | null;
}

export interface ClientRoofingPmRecord {
  id: string;
  reference: string;
  status: ClientRoofingPmStatus;
  building: {
    id: string;
    name: string;
    address: string | null;
  } | null;
  section: {
    id: string;
    name: string;
  } | null;
  inspectionDate: string | null;
  inspectorName: string;
  weather: string | null;
  roofConditions: unknown;
  flashingConditions: unknown;
  wallConditions: unknown;
  copingConditions: unknown;
  drainConditions: unknown;
  comments: string | null;
  repairsMade: string | null;
  repairsCount: number;
  photos: ClientRoofingPmPhoto[];
  reportedAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface ClientRoofingPmListQuery {
  search?: string;
  status?: ClientRoofingPmStatus;
  buildingId?: string;
  page?: number;
  limit?: number;
}

export interface ClientRoofingPmListResponse {
  data: ClientRoofingPmRecord[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const clientPortalApi = {
  async getOverview(): Promise<ClientPortalOverview> {
    const response = await apiClient.get<ClientPortalOverview>(
      '/client-portal/overview',
    );
    return response.data;
  },

  async listLeaks(
    query: ClientLeakListQuery = {},
  ): Promise<ClientLeakListResponse> {
    const response = await apiClient.get<ClientLeakListResponse>(
      '/client-portal/leaks',
      { params: query },
    );
    return response.data;
  },

  async getLeak(reference: string): Promise<ClientLeakRecord> {
    const response = await apiClient.get<ClientLeakRecord>(
      `/client-portal/leaks/${encodeURIComponent(reference)}`,
    );
    return response.data;
  },

  async getLeakPhoto(reference: string, photoId: string): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `/client-portal/leaks/${encodeURIComponent(reference)}/photos/${encodeURIComponent(photoId)}/content`,
      { responseType: 'blob' },
    );
    return response.data;
  },

  async listRoofingPms(
    query: ClientRoofingPmListQuery = {},
  ): Promise<ClientRoofingPmListResponse> {
    const response = await apiClient.get<ClientRoofingPmListResponse>(
      '/client-portal/roofing-pms',
      { params: query },
    );
    return response.data;
  },

  async getRoofingPm(reference: string): Promise<ClientRoofingPmRecord> {
    const response = await apiClient.get<ClientRoofingPmRecord>(
      `/client-portal/roofing-pms/${encodeURIComponent(reference)}`,
    );
    return response.data;
  },

  async getRoofingPmPhoto(
    reference: string,
    photoId: string,
  ): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `/client-portal/roofing-pms/${encodeURIComponent(reference)}/photos/${encodeURIComponent(photoId)}/content`,
      { responseType: 'blob' },
    );
    return response.data;
  },
};

export { getApiErrorMessage };
