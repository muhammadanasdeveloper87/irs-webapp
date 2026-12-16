import { apiClient } from '@/services/auth.service';
import type {
  HvacScheduleFormInputs,
  ScheduleFrequency,
  ScheduleStatus,
} from '@/types/HvacSchedules';

export interface HvacScheduleRecord {
  id: string;
  unitId: string;
  unitName: string;
  frequency: ScheduleFrequency;
  nextVisit: string;
  endDate: string | null;
  status: ScheduleStatus;
  unit: {
    id: string;
    name: string;
    archivedAt: string | null;
    building: { id: string; name: string };
  };
  createdAt: string;
  updatedAt: string;
}

export interface HvacScheduleListResponse {
  data: HvacScheduleRecord[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface HvacScheduleListQuery {
  search?: string;
  frequency?: ScheduleFrequency | '';
  status?: 'active' | 'stopped' | 'all';
  page?: number;
  limit?: number;
}

function toPayload(values: HvacScheduleFormInputs) {
  return {
    unitId: values.unitId,
    frequency: values.frequency,
    nextVisit: values.nextVisit,
    endDate: values.endDate || null,
  };
}

export const hvacSchedulesApi = {
  async list(query: HvacScheduleListQuery = {}): Promise<HvacScheduleListResponse> {
    const response = await apiClient.get<HvacScheduleListResponse>('/hvac-schedules', {
      params: query,
    });
    return response.data;
  },

  async listAll(): Promise<HvacScheduleRecord[]> {
    const [activeFirst, stoppedFirst] = await Promise.all([
      this.list({ status: 'active', page: 1, limit: 100 }),
      this.list({ status: 'stopped', page: 1, limit: 100 }),
    ]);

    const activePageRequests: Promise<HvacScheduleListResponse>[] = [];
    for (let page = 2; page <= activeFirst.meta.totalPages; page += 1) {
      activePageRequests.push(this.list({ status: 'active', page, limit: 100 }));
    }
    const stoppedPageRequests: Promise<HvacScheduleListResponse>[] = [];
    for (let page = 2; page <= stoppedFirst.meta.totalPages; page += 1) {
      stoppedPageRequests.push(this.list({ status: 'stopped', page, limit: 100 }));
    }

    const [activeRemaining, stoppedRemaining] = await Promise.all([
      Promise.all(activePageRequests),
      Promise.all(stoppedPageRequests),
    ]);

    return [
      ...activeFirst.data,
      ...activeRemaining.flatMap((result) => result.data),
      ...stoppedFirst.data,
      ...stoppedRemaining.flatMap((result) => result.data),
    ];
  },

  async get(id: string): Promise<HvacScheduleRecord> {
    const response = await apiClient.get<HvacScheduleRecord>(
      `/hvac-schedules/${encodeURIComponent(id)}`,
    );
    return response.data;
  },

  async create(values: HvacScheduleFormInputs): Promise<HvacScheduleRecord> {
    const response = await apiClient.post<HvacScheduleRecord>(
      '/hvac-schedules',
      toPayload(values),
    );
    return response.data;
  },

  async update(id: string, values: HvacScheduleFormInputs): Promise<HvacScheduleRecord> {
    const response = await apiClient.patch<HvacScheduleRecord>(
      `/hvac-schedules/${encodeURIComponent(id)}`,
      toPayload(values),
    );
    return response.data;
  },

  async stop(id: string): Promise<void> {
    await apiClient.patch(`/hvac-schedules/${encodeURIComponent(id)}/stop`);
  },

  async resume(id: string): Promise<void> {
    await apiClient.patch(`/hvac-schedules/${encodeURIComponent(id)}/resume`);
  },
};
