// types/BudgetPlanning.ts

export type PlanStatus = "Draft" | "Active" | "Archived";
export type RoofSystem = "EPDM" | "Shingle" | "BUR" | "TPO";
export type SectionCondition = "Good" | "Fair" | "Poor";
export type WorkAction = "Restore" | "Defer" | "Replace";

// Cost per sq ft for each work action (Defer is always $0)
export interface PlanRates {
  restorePerSqFt: number;
  replacePerSqFt: number;
}

// One row of the "Roof Section Work Plan" table
export interface BudgetSectionItem {
  id: string;
  building: string;
  sectionName: string;
  installYear: number;
  system: RoofSystem;
  area: number; // sq ft
  condition: SectionCondition;
  action: WorkAction;
  year: number; // year the work is planned
  notes: string;
}

export interface BudgetPlanItem {
  id: string;
  name: string;
  client: string;
  status: PlanStatus;
  firstYear: number;
  years: number;
  annualCap: number;
  annualPmAmount: number; // PM program cost per year
  currentYearCapital: number;
  rates: PlanRates;
  sections: BudgetSectionItem[];
}

// Form values are strings because they come from inputs/selects
export interface BudgetPlanFormInputs {
  name: string;
  client: string;
  firstYear: string;
  years: string;
  annualCap: string;
  annualPmAmount: string;
  currentYearCapital: string;
  status: "Draft" | "Active";
}