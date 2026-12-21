export type TeamRole = 'Admin' | 'Manager' | 'Technician';
export type TeamAvailability = 'On duty' | 'Off today' | 'Admin' | 'Manager' | 'Inactive';
export type TeamActiveStatus = 'Active' | 'Inactive';

export interface AssignedJob {
  job: string;
  due: string;
  status: string;
  priority: string;
}
export interface RecentJob {
  reference: string;
  type: string;
  status: string;
}
export interface TeamWorkload {
  text: string;
  capacityText: string;
  percentage: number;
  note: string;
}
export interface TeamMemberItem {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  role: TeamRole;
  jobs: number | string;
  capacity: string;
  skills: string;
  status: TeamAvailability;
  activeStatus: TeamActiveStatus;
  subtitle: string;
  workload: TeamWorkload;
  assignedJobs: AssignedJob[];
  recentJobs: RecentJob[];
}
export interface AddMemberInputs {
  name: string;
  email: string;
  role: TeamRole;
}
export interface TeamFilterInputs {
  role: string;
  status: string;
}
