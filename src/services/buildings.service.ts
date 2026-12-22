import { apiClient, getApiErrorMessage } from '@/services/auth.service';

export type BuildingType = 'ROOFING' | 'HVAC' | 'BOTH';
export type BuildingWarrantySummary = 'ALL' | 'SOME' | 'NONE';

export interface BuildingRoofSection {
  id: string;
  label: string;
  squareFeet: number | null;
  warranty: boolean | null;
  membrane: string | null;
  profile: string | null;
  deck: string | null;
  insulation: string | null;
  coping: string | null;
  wallType: string | null;
  installYear: number | null;
  lifeExpectancy: number | null;
  condition: string | null;
  notes: string | null;
}

export interface BuildingRecord {
  id: string;
  clientId: string | null;
  client: { id: string; name: string } | null;
  name: string;
  address: string | null;
  type: BuildingType;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  roofSections: BuildingRoofSection[];
  roofSectionCount: number;
  hvacUnitCount: number;
  totalRoofAreaSqFt: number;
  warrantySummary: BuildingWarrantySummary;
}

export interface BuildingFormValues {
  name: string;
  address: string;
  clientId: string;
  type: BuildingType;
}

export interface BuildingListQuery {
  search?: string;
  status?: 'active' | 'archived' | 'all';
  type?: BuildingType | '';
  clientId?: string;
  page?: number;
  limit?: number;
}

export interface BuildingListResponse {
  data: BuildingRecord[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export const buildingsApi = {
  async list(query: BuildingListQuery = {}): Promise<BuildingListResponse> {
    const response = await apiClient.get<BuildingListResponse>('/buildings', {
      params: query,
    });
    return response.data;
  },

  async get(id: string): Promise<BuildingRecord> {
    const response = await apiClient.get<BuildingRecord>(
      `/buildings/${encodeURIComponent(id)}`,
    );
    return response.data;
  },

  async create(values: BuildingFormValues): Promise<BuildingRecord> {
    const response = await apiClient.post<BuildingRecord>('/buildings', {
      ...values,
      clientId: values.clientId || null,
    });
    return response.data;
  },

  async update(
    id: string,
    values: BuildingFormValues,
  ): Promise<BuildingRecord> {
    const response = await apiClient.patch<BuildingRecord>(
      `/buildings/${encodeURIComponent(id)}`,
      {
        ...values,
        clientId: values.clientId || null,
      },
    );
    return response.data;
  },

  async archive(id: string): Promise<void> {
    await apiClient.patch(`/buildings/${encodeURIComponent(id)}/archive`);
  },

  async restore(id: string): Promise<void> {
    await apiClient.patch(`/buildings/${encodeURIComponent(id)}/restore`);
  },
};

export { getApiErrorMessage };
