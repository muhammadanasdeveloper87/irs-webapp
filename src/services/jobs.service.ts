import { apiClient, getApiErrorMessage } from '@/services/auth.service';
import type { JobItem, JobAssigned, JobDiaryItem } from '@/utils/lists';

export type JobType = 'Leak' | 'Roofing PM' | 'HVAC PM' | 'Custom';
export type JobStatus = 'New' | 'In Progress' | 'Needs Approval' | 'Completed';

export interface JobPhotoRecord {
  id: string;
  filename: string;
  mimeType: string;
  category: 'REPORT' | 'WORK';
  size: number;
  uploadedAt: string;
  updatedAt: string;
}

export interface JobRecord extends JobItem {
  id: string;
  projectName: string;
  buildingId: string;
  clientId: string;
  photos: JobPhotoRecord[];
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  assigned: Array<JobAssigned & { id: string }>;
  diary: Array<JobDiaryItem & { id: string; author: string }>;
}

export interface JobCreateValues {
  type: JobType;
  projectName: string;
  buildingId: string;
  clientId: string;
  notes: string[];
  assignedUserIds?: string[];
}

export interface JobListQuery {
  search?: string;
  type?: JobType | '';
  status?: JobStatus | '';
  clientId?: string;
  assignedUserId?: string;
  archived?: boolean;
  page?: number;
  limit?: number;
}

export interface JobListResponse {
  data: JobRecord[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export const jobsApi = {
  async list(query: JobListQuery = {}): Promise<JobListResponse> {
    const response = await apiClient.get<JobListResponse>('/jobs', {
      params: {
        ...query,
        archived: query.archived === undefined ? false : query.archived,
      },
    });
    return response.data;
  },

  async listAll(archived = false): Promise<JobRecord[]> {
    const first = await this.list({ archived, page: 1, limit: 100 });
    if (first.meta.totalPages <= 1) return first.data;
    const remaining = await Promise.all(
      Array.from({ length: first.meta.totalPages - 1 }, (_, index) =>
        this.list({ archived, page: index + 2, limit: 100 }),
      ),
    );
    return [...first.data, ...remaining.flatMap((page) => page.data)];
  },

  async get(reference: string): Promise<JobRecord> {
    const response = await apiClient.get<JobRecord>(`/jobs/${encodeURIComponent(reference)}`);
    return response.data;
  },

  async create(values: JobCreateValues): Promise<JobRecord> {
    const response = await apiClient.post<JobRecord>('/jobs', values);
    return response.data;
  },

  async updateStatus(reference: string, status: JobStatus): Promise<JobRecord> {
    const response = await apiClient.patch<JobRecord>(`/jobs/${encodeURIComponent(reference)}`, { status });
    return response.data;
  },

  async addDiaryNote(reference: string, note: string): Promise<JobRecord> {
    const response = await apiClient.post<JobRecord>(`/jobs/${encodeURIComponent(reference)}/diary`, { note });
    return response.data;
  },

  async assign(reference: string, teamMemberIds: string[]): Promise<JobRecord> {
    const response = await apiClient.patch<JobRecord>(`/jobs/${encodeURIComponent(reference)}/assignments`, { teamMemberIds });
    return response.data;
  },

  async archive(reference: string): Promise<void> {
    await apiClient.patch(`/jobs/${encodeURIComponent(reference)}/archive`);
  },

  async restore(reference: string): Promise<void> {
    await apiClient.patch(`/jobs/${encodeURIComponent(reference)}/restore`);
  },

  async uploadPhotos(reference: string, files: File[], category: 'REPORT' | 'WORK' = 'REPORT'): Promise<JobRecord> {
    const form = new FormData();
    files.forEach((file) => form.append('photos', file));
    form.append('category', category);
    const response = await apiClient.post<JobRecord>(
      `/jobs/${encodeURIComponent(reference)}/photos`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return response.data;
  },

  async replacePhoto(reference: string, photoId: string, file: File): Promise<JobRecord> {
    const form = new FormData();
    form.append('photo', file);
    const response = await apiClient.put<JobRecord>(
      `/jobs/${encodeURIComponent(reference)}/photos/${encodeURIComponent(photoId)}`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return response.data;
  },

  async deletePhoto(reference: string, photoId: string): Promise<void> {
    await apiClient.delete(`/jobs/${encodeURIComponent(reference)}/photos/${encodeURIComponent(photoId)}`);
  },

  async photoBlob(reference: string, photoId: string): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `/jobs/${encodeURIComponent(reference)}/photos/${encodeURIComponent(photoId)}/content`,
      { responseType: 'blob' },
    );
    return response.data;
  },
};

export { getApiErrorMessage };
