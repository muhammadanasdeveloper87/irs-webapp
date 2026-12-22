import { apiClient } from '@/services/auth.service';

export interface ClientPortalInvitationInfo {
  name: string;
  email: string;
  organizationName: string;
  expiresAt: string;
}

export const clientPortalInvitationsApi = {
  async validate(token: string): Promise<ClientPortalInvitationInfo> {
    const response = await apiClient.get<ClientPortalInvitationInfo>(
      `/client-portal-invitations/${encodeURIComponent(token)}`,
    );
    return response.data;
  },

  async accept(token: string, password: string): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post<{ success: boolean; message: string }>(
      '/client-portal-invitations/accept',
      { token, password },
    );
    return response.data;
  },
};
