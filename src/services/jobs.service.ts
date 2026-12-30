import { apiClient, getApiErrorMessage } from '@/services/auth.service';
import { compressImage } from '@/services/image-compress';
import type { JobItem, JobAssigned, JobDiaryItem } from '@/utils/lists';

export type JobType = 'Leak' | 'Roofing PM' | 'HVAC PM' | 'Custom Assignment';
export type JobStatus = 'New' | 'In Progress' | 'Needs Approval' | 'Completed' | 'Cancelled By Worker';
export type JobSource = 'ADMIN' | 'TEAM' | 'CUSTODIAN' | 'SYSTEM';

export interface JobPhotoRecord {
  id: string;
  filename: string;
  mimeType: string;
  category: 'REPORT' | 'WORK';
  size: number;
  uploadedAt: string;
  updatedAt: string;
}

export interface JobAttachmentRecord {
  id: string;
  filename: string;
  mimeType: string;
  category: 'REPORT' | 'WORK';
  size: number;
  uploadedByName: string;
  uploadedAt: string;
}

export interface JobRecord extends JobItem {
  id: string;
  projectName: string;
  buildingId: string | null;
  clientId: string | null;
  isAllTeam: boolean;
  managerId: string | null;
  manager: { id: string; name: string } | null;
  source: JobSource;
  completedAt: string | null;
  completedById: string | null;
  completedByName: string | null;
  createdById: string | null;
  createdByName: string | null;
  building: { id: string; name: string; address: string | null; type: string; clientId: string | null } | null;
  photos: JobPhotoRecord[];
  attachments: JobAttachmentRecord[];
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  assigned: Array<JobAssigned & { id: string }>;
  diary: Array<JobDiaryItem & { id: string; author: string; eventType?: string; metadata?: unknown }>;
  notes: Array<{ id: string; authorId: string | null; author: string; text: string; editedAt: string | null; createdAt: string }>;
  leakDetails?: {
    id?: string;
    roofSection?: { id: string; label: string } | null;
    reporterFirstName?: string | null;
    reporterLastName?: string | null;
    reporterPhone?: string | null;
    reporterEmail?: string | null;
    severity?: string | null;
    originalLocked?: boolean;
  } | null;
  roofingPmDetails?: {
    id?: string;
    roofSection?: { id: string; label: string } | null;
    inspectionDate?: string | null;
    inspectorName?: string;
    weather?: string | null;
    roofConditions?: unknown;
    flashingConditions?: unknown;
    wallConditions?: unknown;
    copingConditions?: unknown;
    drainConditions?: unknown;
    comments?: string | null;
    repairsMade?: string | null;
    repairsCount?: number;
  } | null;
  hvacPmVisit?: {
    id?: string;
    hvacUnit?: { id: string; name: string } | null;
    visitDate?: string | null;
    technicianName?: string | null;
    furnaceTypeSnapshot?: string | null;
    maintenancePlanSnapshot?: string | null;
    checklist?: unknown;
    comments?: string | null;
  } | null;
  customDetails?: { id?: string; title: string; description?: string | null } | null;
}

export interface JobCreateValues {
  type: JobType;
  projectName?: string;
  title?: string;
  buildingId?: string;
  clientId?: string;
  description?: string;
  notes?: string[];
  isAllTeam?: boolean;
  assignedUserIds?: string[];
  roofSectionId?: string;
  hvacUnitId?: string;
  inspectionDate?: string;
  visitDate?: string;
  weather?: string;
  reporterName?: string;
  reporterFirstName?: string;
  reporterLastName?: string;
  reporterPhone?: string;
  reporterEmail?: string;
  severity?: string;
}

export interface JobListQuery {
  search?: string;
  type?: JobType | '';
  status?: JobStatus | '';
  clientId?: string;
  buildingId?: string;
  assignedUserId?: string;
  assignment?: 'all-team' | 'assigned';
  from?: string;
  to?: string;
  archived?: boolean;
  page?: number;
  limit?: number;
}

export interface JobListResponse {
  data: JobRecord[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

const CORE_JOBS = '/jobs';

export const jobsApi = {
  async list(query: JobListQuery = {}): Promise<JobListResponse> {
    const response = await apiClient.get<JobListResponse>(CORE_JOBS, {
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
    const response = await apiClient.get<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}`);
    return response.data;
  },

  async create(values: JobCreateValues): Promise<JobRecord> {
    const response = await apiClient.post<JobRecord>(CORE_JOBS, values);
    return response.data;
  },

  async updateStatus(reference: string, status: JobStatus): Promise<JobRecord> {
    const response = await apiClient.patch<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}`, { status });
    return response.data;
  },

  async updateFields(reference: string, values: Partial<JobCreateValues> & { description?: string }): Promise<JobRecord> {
    const response = await apiClient.patch<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}`, values);
    return response.data;
  },

  async addDiaryNote(reference: string, note: string): Promise<JobRecord> {
    const response = await apiClient.post<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}/diary`, { note });
    return response.data;
  },

  async editNote(reference: string, noteId: string, note: string): Promise<JobRecord> {
    const response = await apiClient.patch<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}/notes/${encodeURIComponent(noteId)}`, { note });
    return response.data;
  },

  async claim(reference: string): Promise<JobRecord> {
    const response = await apiClient.post<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}/claim`);
    return response.data;
  },

  async assignManager(reference: string, managerId: string | null): Promise<JobRecord> {
    const response = await apiClient.patch<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}/manager`, { managerId });
    return response.data;
  },

  async assign(reference: string, teamMemberIds: string[], allTeam = false): Promise<JobRecord> {
    const response = await apiClient.patch<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}/assignments`, {
      teamMemberIds,
      allTeam,
    });
    return response.data;
  },

  async moveToAllTeam(reference: string): Promise<JobRecord> {
    return this.assign(reference, [], true);
  },

  async archive(reference: string): Promise<void> {
    await apiClient.patch(`${CORE_JOBS}/${encodeURIComponent(reference)}/archive`);
  },

  async restore(reference: string): Promise<void> {
    await apiClient.patch(`${CORE_JOBS}/${encodeURIComponent(reference)}/restore`);
  },

  async uploadPhotos(reference: string, files: File[], category: 'REPORT' | 'WORK' = 'REPORT'): Promise<JobRecord> {
    if (!files.length) return this.get(reference);
    let latest: JobRecord | null = null;
    for (let offset = 0; offset < files.length; offset += 5) {
      const form = new FormData();
      const batch = await Promise.all(files.slice(offset, offset + 5).map(compressImage));
      batch.forEach((file) => form.append('photos', file));
      form.append('category', category);
      const response = await apiClient.post<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}/photos`, form);
      latest = response.data;
    }
    return latest as JobRecord;
  },

  async replacePhoto(reference: string, photoId: string, file: File): Promise<JobRecord> {
    const form = new FormData();
    form.append('photo', await compressImage(file));
    const response = await apiClient.put<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}/photos/${encodeURIComponent(photoId)}`, form);
    return response.data;
  },

  async deletePhoto(reference: string, photoId: string): Promise<void> {
    await apiClient.delete(`${CORE_JOBS}/${encodeURIComponent(reference)}/photos/${encodeURIComponent(photoId)}`);
  },

  async photoBlob(reference: string, photoId: string): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `${CORE_JOBS}/${encodeURIComponent(reference)}/photos/${encodeURIComponent(photoId)}/content`,
      { responseType: 'blob' },
    );
    return response.data;
  },

  async uploadAttachments(reference: string, files: File[]): Promise<JobRecord> {
    if (!files.length) return this.get(reference);
    let latest: JobRecord | null = null;
    for (let offset = 0; offset < files.length; offset += 5) {
      const form = new FormData();
      files.slice(offset, offset + 5).forEach((file) => form.append('files', file));
      const response = await apiClient.post<JobRecord>(`${CORE_JOBS}/${encodeURIComponent(reference)}/attachments`, form);
      latest = response.data;
    }
    return latest as JobRecord;
  },

  async attachmentBlob(reference: string, attachmentId: string): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `${CORE_JOBS}/${encodeURIComponent(reference)}/attachments/${encodeURIComponent(attachmentId)}/content`,
      { responseType: 'blob' },
    );
    return response.data;
  },
};

export { getApiErrorMessage };
