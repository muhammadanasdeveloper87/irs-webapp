export type RoofSystem = 'EPDM' | 'Shingle' | 'BUR' | 'TPO';
export type RoofCondition = 'Good' | 'Fair' | 'Poor';

export interface RoofSectionItem {
  id: string;
  buildingId: string;
  sectionName: string;
  building: string;
  roofSystem: RoofSystem;
  area: string;
  installYear: string;
  condition: RoofCondition | '';
  isArchived: boolean;
}

export interface RoofSectionFormInputs {
  buildingId: string;
  sectionName: string;
  roofSystem: RoofSystem;
  squareFeet: string;
  installYear: string;
  condition: RoofCondition | '';
}

export interface RoofSectionFilterInputs {
  buildingId: string;
  condition: string;
}

export interface RoofSectionBuildingOption {
  label: string;
  value: string;
}
