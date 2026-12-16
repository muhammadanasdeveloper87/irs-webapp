import { apiClient, getApiErrorMessage } from '@/services/auth.service';
import type { RoofCondition, RoofSystem } from '@/types/RoofSections';

export interface RoofSectionRecord {
  id: string;
  buildingId: string;
  building: { id: string; name: string };
  label: string;
  squareFeet: number | null;
  membrane: string | null;
  profile: string | null;
  deck: string | null;
  insulation: string | null;
  coping: string | null;
  wallType: string | null;
  installYear: number | null;
  lifeExpectancy: number | null;
  condition: string | null;
  warranty: boolean | null;
  notes: string | null;
  archivedAt: string | null;
}

export interface RoofSectionFormValues {
  buildingId: string;
  sectionName: string;
  roofSystem: RoofSystem;
  squareFeet: string;
  installYear: string;
  condition: RoofCondition | '';
}

export interface RoofSectionListQuery {
  search?: string;
  status?: 'active' | 'archived' | 'all';
  buildingId?: string;
  condition?: RoofCondition | '';
  page?: number;
  limit?: number;
}

export interface RoofSectionListResponse {
  data: RoofSectionRecord[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

function toPayload(values: RoofSectionFormValues) {
  return {
    buildingId: values.buildingId,
    sectionName: values.sectionName,
    roofSystem: values.roofSystem,
    squareFeet: Number(values.squareFeet),
    installYear: values.installYear ? Number(values.installYear) : null,
    condition: values.condition || null,
  };
}

export const roofSectionsApi = {
  async list(query: RoofSectionListQuery = {}): Promise<RoofSectionListResponse> {
    const response = await apiClient.get<RoofSectionListResponse>('/roof-sections', { params: query });
    return response.data;
  },
  async get(id: string): Promise<RoofSectionRecord> {
    const response = await apiClient.get<RoofSectionRecord>(`/roof-sections/${encodeURIComponent(id)}`);
    return response.data;
  },
  async create(values: RoofSectionFormValues): Promise<RoofSectionRecord> {
    const response = await apiClient.post<RoofSectionRecord>('/roof-sections', toPayload(values));
    return response.data;
  },
  async update(id: string, values: RoofSectionFormValues): Promise<RoofSectionRecord> {
    const response = await apiClient.patch<RoofSectionRecord>(`/roof-sections/${encodeURIComponent(id)}`, toPayload(values));
    return response.data;
  },
  async archive(id: string): Promise<void> {
    await apiClient.patch(`/roof-sections/${encodeURIComponent(id)}/archive`);
  },
  async restore(id: string): Promise<void> {
    await apiClient.patch(`/roof-sections/${encodeURIComponent(id)}/restore`);
  },
};

export { getApiErrorMessage };
