export type {
  BuildingFormValues as AddBuildingInputs,
  BuildingRecord as BuildingItem,
  BuildingRoofSection as RoofSection,
  BuildingType,
} from '@/services/buildings.service';

// Compatibility type retained for legacy Client screens that display
// linked-building summaries.
export interface LinkedBuilding {
  name: string;
  sqFt: string;
  type: string;
  openJobs: number;
}
