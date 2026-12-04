export interface LinkedBuilding {
  name: string;
  sqFt: string;
  type: string;
  openJobs: number;
}

export interface AddBuildingInputs {
  name: string;
  address: string;
  client: string;
}

export interface BuildingItem {
  id: string;
  name: string;
  address: string;
  client: string;
  sections: number;
  sqFt: string;
  openJobs: number;
  warranty: string;
  warrantyStatus: string;
  status: "Active" | "Archived";
  roofSections: RoofSection[];
  recentJobs: RecentJob[];
}

export interface RoofSection {
  section: string;
  sqFt: string;
  warranty: string;
  warrantyStatus: string;
  openJobs: number;
}
export interface RecentJob {
  reference: string;
  type: string;
  status: string;
}