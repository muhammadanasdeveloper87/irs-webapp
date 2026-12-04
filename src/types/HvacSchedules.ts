// types/HvacSchedules.ts

export type ScheduleFrequency = "Monthly" | "Quarterly" | "Semiannual" | "Annual";
export type ScheduleStatus = "Active" | "Stopped";

export interface HvacScheduleItem {
  id: string;
  unitId: string; // references HvacUnitItem.id
  unitName: string; // denormalized for display/search (e.g. "RTU-01")
  frequency: ScheduleFrequency;
  nextVisit: string; // ISO date: "2027-01-10"
  endDate: string | null; // ISO date or null => "No end date"
  status: ScheduleStatus;
}

// Form values are strings because they come from inputs/selects
export interface HvacScheduleFormInputs {
  unitId: string;
  frequency: ScheduleFrequency;
  nextVisit: string;
  endDate: string; // "" when no end date
}

export interface HvacScheduleFilterInputs {
  frequency: string;
  status: string;
}