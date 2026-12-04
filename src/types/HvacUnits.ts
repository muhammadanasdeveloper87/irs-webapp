// types/HvacUnits.ts

export type MaintenancePlan = "Monthly" | "Quarterly" | "Semiannual" | "Annual";

export interface HvacUnitItem {
  id: string;
  unitName: string;
  building: string;
  equipmentType: string;
  furnaceEfficiency: number; // percentage, e.g. 80 -> "80%"
  maintenancePlan: MaintenancePlan;
  isArchived: boolean;
}

// Form values are strings because they come from inputs/selects
export interface HvacUnitFormInputs {
  building: string;
  unitName: string;
  equipmentType: string;
  furnaceType: string; // "80" | "90" | "95"
  maintenancePlan: MaintenancePlan;
}

export interface HvacUnitFilterInputs {
  building: string;
  plan: string;
}