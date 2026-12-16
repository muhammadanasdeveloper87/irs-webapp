import { apiClient, getApiErrorMessage } from '@/services/auth.service';
import type { MaintenancePlan } from '@/types/HvacUnits';

export interface HvacUnitRecord {
  id: string;
  buildingId: string;
  building: { id: string; name: string; address: string | null };
  name: string;
  location: string | null;
  equipmentType: string | null;
  furnaceType: string | null;
  maintenancePlan: string | null;
  notes: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HvacUnitFormValues {
  buildingId: string;
  unitName: string;
  equipmentType: string;
  furnaceType: string;
  maintenancePlan: MaintenancePlan | '';
  location: string;
  notes: string;
}

export interface HvacUnitListQuery {
  search?: string;
  status?: 'active' | 'archived' | 'all';
  buildingId?: string;
  maintenancePlan?: MaintenancePlan | '';
  page?: number;
  limit?: number;
}

export interface HvacUnitListResponse {
  data: HvacUnitRecord[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

function toPayload(values: HvacUnitFormValues) {
  return {
    buildingId: values.buildingId,
    unitName: values.unitName.trim(),
    equipmentType: values.equipmentType.trim(),
    furnaceType: values.furnaceType || null,
    maintenancePlan: values.maintenancePlan || null,
    location: values.location.trim() || null,
    notes: values.notes.trim() || null,
  };
}

export const hvacUnitsApi = {
  async list(query: HvacUnitListQuery = {}): Promise<HvacUnitListResponse> {
    const response = await apiClient.get<HvacUnitListResponse>('/hvac-units', { params: query });
    return response.data;
  },
  async get(id: string): Promise<HvacUnitRecord> {
    const response = await apiClient.get<HvacUnitRecord>(`/hvac-units/${encodeURIComponent(id)}`);
    return response.data;
  },
  async create(values: HvacUnitFormValues): Promise<HvacUnitRecord> {
    const response = await apiClient.post<HvacUnitRecord>('/hvac-units', toPayload(values));
    return response.data;
  },
  async update(id: string, values: HvacUnitFormValues): Promise<HvacUnitRecord> {
    const response = await apiClient.patch<HvacUnitRecord>(`/hvac-units/${encodeURIComponent(id)}`, toPayload(values));
    return response.data;
  },
  async archive(id: string): Promise<void> {
    await apiClient.patch(`/hvac-units/${encodeURIComponent(id)}/archive`);
  },
  async restore(id: string): Promise<void> {
    await apiClient.patch(`/hvac-units/${encodeURIComponent(id)}/restore`);
  },
};

export { getApiErrorMessage };
