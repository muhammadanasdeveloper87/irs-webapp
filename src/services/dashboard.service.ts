import { apiClient, getApiErrorMessage } from '@/services/auth.service';

export interface DashboardWeeklyJobDay {
  date: string;
  label: string;
  created: number;
  completed: number;
}

export interface DashboardApprovalItem {
  reference: string;
  type: string;
  description: string;
  waitingSince: string;
  waitingLabel: string;
}

export interface DashboardActivityItem {
  id: string;
  reference: string;
  type: string;
  author: string;
  description: string;
  eventType: string;
  timestamp: string;
}

export interface DashboardTechnician {
  id: string;
  name: string;
  activeJobCount: number;
}

export interface DashboardSummary {
  generatedAt: string;
  user: { name: string };
  clients: {
    activeCount: number;
    newThisMonth: number;
  };
  jobs: {
    openCount: number;
    completedThisWeek: number;
  };
  weeklyJobs: DashboardWeeklyJobDay[];
  approvals: {
    count: number;
    oldestWaiting: { since: string; label: string } | null;
    items: DashboardApprovalItem[];
  };
  recentActivity: DashboardActivityItem[];
  technicians: DashboardTechnician[];
}

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummary> {
    const response = await apiClient.get<DashboardSummary>('/dashboard/summary');
    return response.data;
  },
};

export { getApiErrorMessage };
