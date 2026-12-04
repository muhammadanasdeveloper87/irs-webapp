
export type RoofSystem = "EPDM" | "Shingle" | "BUR" | "TPO";

export type RoofCondition = "Good" | "Fair" | "Poor";

export interface RoofSectionItem {
  id: string;
  sectionName: string;
  building: string;
  roofSystem: RoofSystem;
  area: string;
  installYear: string;
  condition: RoofCondition;
  isArchived: boolean;
}

export interface RoofSectionFormInputs {
  building: string;
  sectionName: string;
  roofSystem: RoofSystem;
  squareFeet: string;
  installYear: string;
  condition: RoofCondition;
}

export interface RoofSectionFilterInputs {
  building: string;
  condition: string;
}
