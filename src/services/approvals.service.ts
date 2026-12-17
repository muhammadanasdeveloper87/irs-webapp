import { apiClient } from '@/services/auth.service';
import type { JobPhotoRecord } from '@/services/jobs.service';

export type ApprovalDecision = 'APPROVED' | 'COMPLETED' | 'DECLINED';

export interface ApprovalQueueItem {
  id: string;
  reference: string;
  type: string;
  location: string;
  client: string;
  status: string;
  timeBadge: string;
  timeBadgeVariant: 'rose' | 'amber';
  flaggedText: string;
  tag: string;
  details: string;
  workNote: string;
  notePlaceholder: string;
  createdAt: string;
  updatedAt: string;
  assigned: Array<{ id: string; name: string; initials: string; color: string }>;
  photos: JobPhotoRecord[];
  diary: Array<{ id: string; author: string; text: string; color: string; time: string }>;
}

export interface ApprovalsMetrics {
  waiting: { count: number; label: string };
  oldest: { value: string; label: string };
  declined: { count: number; label: string; badge: string };
}

export interface ApprovalsListResponse {
  data: ApprovalQueueItem[];
  metrics: ApprovalsMetrics;
}

export interface ApprovalDecisionResponse {
  success: boolean;
  reference: string;
  decision: ApprovalDecision;
  status: string;
  message: string;
}

export const approvalsApi = {
  async list(): Promise<ApprovalsListResponse> {
    const response = await apiClient.get<ApprovalsListResponse>('/approvals');
    return response.data;
  },

  async decide(reference: string, decision: ApprovalDecision, note?: string): Promise<ApprovalDecisionResponse> {
    const response = await apiClient.post<ApprovalDecisionResponse>(
      `/approvals/${encodeURIComponent(reference)}/decision`,
      { decision, note: note?.trim() || undefined },
    );
    return response.data;
  },
};
