export type ScheduleFrequency = 'Monthly' | 'Quarterly' | 'Semiannual' | 'Annual';
export type ScheduleStatus = 'Active' | 'Stopped';

export interface HvacScheduleItem {
  id: string;
  unitId: string;
  unitName: string;
  frequency: ScheduleFrequency;
  nextVisit: string;
  endDate: string | null;
  status: ScheduleStatus;
}

export interface HvacScheduleFormInputs {
  unitId: string;
  frequency: ScheduleFrequency;
  nextVisit: string;
  endDate: string;
}

export interface HvacScheduleFilterInputs {
  frequency: string;
  status: string;
}

export interface HvacScheduleUnitOption {
  label: string;
  value: string;
}
