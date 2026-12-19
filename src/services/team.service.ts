import { apiClient } from '@/services/auth.service';
import type { AddMemberInputs, TeamMemberItem } from '@/types/Team';

export interface TeamListResponse {
  data: TeamMemberItem[];
}

export interface TeamInvitationResponse {
  success: boolean;
  email: string;
  expiresAt: string;
  inviteUrl: string;
  delivery: 'manual-link';
}

export interface TeamInvitationInfo {
  name: string;
  email: string;
  role: string;
  expiresAt: string;
}

export const teamApi = {
  async list(status: 'all' | 'active' | 'inactive' = 'all'): Promise<TeamListResponse> {
    const response = await apiClient.get<TeamListResponse>('/team', { params: { status } });
    return response.data;
  },

  async invite(values: AddMemberInputs): Promise<TeamInvitationResponse> {
    const response = await apiClient.post<TeamInvitationResponse>('/team/invitations', values);
    return response.data;
  },

  async update(id: string, values: Pick<TeamMemberItem, 'firstName' | 'lastName' | 'phone' | 'role'> & { email?: string }): Promise<TeamMemberItem> {
    const response = await apiClient.patch<TeamMemberItem>(`/team/${encodeURIComponent(id)}`, values);
    return response.data;
  },

  async deactivate(id: string): Promise<void> {
    await apiClient.patch(`/team/${encodeURIComponent(id)}/deactivate`);
  },

  async activate(id: string): Promise<void> {
    await apiClient.patch(`/team/${encodeURIComponent(id)}/activate`);
  },

  async validateInvitation(token: string): Promise<TeamInvitationInfo> {
    const response = await apiClient.get<TeamInvitationInfo>(`/team-invitations/${encodeURIComponent(token)}`);
    return response.data;
  },

  async acceptInvitation(token: string, password: string): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post<{ success: boolean; message: string }>('/team-invitations/accept', {
      token,
      password,
    });
    return response.data;
  },
};
