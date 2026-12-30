import { compressImage } from '@/services/image-compress';
import { apiClient, getApiErrorMessage } from '@/services/auth.service';

export type CustodianLeakStatus = 'Reported' | 'In progress' | 'Awaiting approval' | 'Completed';
export type CustodianSeverity = '' | 'Dripping' | 'Active leak' | 'Standing water' | 'Not sure';

export interface CustodianBuilding {
  id: string;
  name: string;
  address: string | null;
  type: 'ROOFING' | 'BOTH';
  roofSectionCount: number;
  hasRoofDiagram: boolean;
  sections: Array<{ id: string; label: string; squareFeet: number | null }>;
}

export interface CustodianRoofSection {
  id: string;
  label: string;
  squareFeet: number | null;
}

export interface CustodianLeakCreated {
  id: string;
  reference: string;
  status: CustodianLeakStatus;
  building: { id: string; name: string; address: string | null };
  section: { id: string; name: string };
  reporterName: string;
  createdAt: string;
}

export interface CustodianHistoryReport {
  id: string;
  reference: string;
  type: 'Leak';
  description: string;
  building: { id: string; name: string } | null;
  section: { id: string; name: string } | null;
  submittedAt: string;
  status: CustodianLeakStatus;
  completedAt: string | null;
}

export interface CustodianHistoryResponse {
  data: CustodianHistoryReport[];
  summary: {
    total: number;
    reported: number;
    inProgress: number;
    awaitingApproval: number;
    completed: number;
  };
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface CustodianLeakCreateValues {
  submissionId: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  buildingId: string;
  roofSectionId: string;
  description: string;
  severity?: CustodianSeverity;
}

export interface CustodianHistoryQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: CustodianLeakStatus;
  sectionId?: string;
  from?: string;
  to?: string;
}

export interface PhotoUploadResult {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export const custodianPortalApi = {
  async getOverview(): Promise<{ client: { id: string; name: string; address: string | null } }> {
    const response = await apiClient.get('/custodian-portal/overview');
    return response.data;
  },

  async listBuildings(): Promise<{ data: CustodianBuilding[] }> {
    const response = await apiClient.get<{ data: CustodianBuilding[] }>('/custodian-portal/buildings');
    return response.data;
  },

  async listRoofSections(buildingId: string): Promise<{ data: CustodianRoofSection[] }> {
    const response = await apiClient.get<{ data: CustodianRoofSection[] }>(
      `/custodian-portal/buildings/${encodeURIComponent(buildingId)}/roof-sections`,
    );
    return response.data;
  },

  async getRoofDiagram(buildingId: string): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `/custodian-portal/buildings/${encodeURIComponent(buildingId)}/roof-diagram`,
      { responseType: 'blob' },
    );
    return response.data;
  },

  async createLeak(values: CustodianLeakCreateValues): Promise<CustodianLeakCreated> {
    const response = await apiClient.post<CustodianLeakCreated>('/custodian-portal/leaks', values);
    return response.data;
  },

  async uploadPhoto(
    reference: string,
    photo: File,
    uploadId: string,
    onProgress?: (percent: number) => void,
  ): Promise<PhotoUploadResult> {
    const form = new FormData();
    form.append('photo', await compressImage(photo));
    form.append('uploadId', uploadId);
    const response = await apiClient.post<PhotoUploadResult>(
      `/custodian-portal/leaks/${encodeURIComponent(reference)}/photos`,
      form,
      {
        onUploadProgress: (event) => {
          if (event.total) onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        },
      },
    );
    return response.data;
  },

  async listHistory(query: CustodianHistoryQuery = {}): Promise<CustodianHistoryResponse> {
    const response = await apiClient.get<CustodianHistoryResponse>('/custodian-portal/leaks', { params: query });
    return response.data;
  },
};

export { getApiErrorMessage };
