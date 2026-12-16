export type MaintenancePlan = 'Monthly' | 'Quarterly' | 'Semiannual' | 'Annual';

export interface HvacUnitItem {
  id: string;
  buildingId: string;
  unitName: string;
  building: string;
  equipmentType: string;
  furnaceType: string | null;
  furnaceEfficiency: number | null;
  maintenancePlan: MaintenancePlan | null;
  location: string | null;
  notes: string | null;
  isArchived: boolean;
}

export interface HvacUnitFormInputs {
  buildingId: string;
  unitName: string;
  equipmentType: string;
  furnaceType: string;
  maintenancePlan: MaintenancePlan | '';
  location: string;
  notes: string;
}

export interface HvacUnitFilterInputs {
  buildingId: string;
  plan: string;
}

export interface HvacUnitBuildingOption {
  label: string;
  value: string;
}
