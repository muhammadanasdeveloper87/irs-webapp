// Dummy data. Replace with your API calls later.

export type WarrantyStatus = "active" | "expiring";

export interface RoofSection {
  name: string;
  areaSqFt: number;
  warranty: { status: WarrantyStatus; year: number };
  leaks: number;
}

export interface BuildingActivity {
  id: string;
  type: string;
  section: string;
  status: string;
  date: string;
}

export interface Building {
  id: string;
  name: string;
  address: string;
  areaSqFt: number;
  warrantyStatus: WarrantyStatus;
  openLeaks: number;
  imageUrl: string;
  roofImageUrl: string;
  sections: RoofSection[];
  activity: BuildingActivity[];
}

const unsplash = (photoId: string, width: number) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${width}&q=70`;

const ROOF_IMAGE = unsplash("photo-1768677432858-b9a8608dd849", 1400);

export const BUILDINGS: Building[] = [
  {
    id: "harbor-bistro-punch-merchant",
    name: "Harbor Bistro Punch Merchant",
    address: "892 West Madison Street, Chicago",
    areaSqFt: 8400,
    warrantyStatus: "active",
    openLeaks: 1,
    imageUrl: unsplash("photo-1481253127861-534498168948", 800),
    roofImageUrl: ROOF_IMAGE,
    sections: [
      { name: "Section A", areaSqFt: 3100, warranty: { status: "active", year: 2030 }, leaks: 1 },
      { name: "Section B", areaSqFt: 2900, warranty: { status: "active", year: 2030 }, leaks: 0 },
      { name: "Section C", areaSqFt: 2400, warranty: { status: "active", year: 2028 }, leaks: 0 },
    ],
    activity: [
      { id: "L-00147", type: "Leak", section: "Section A", status: "In progress", date: "Nov 26" },
      { id: "RPM-00108", type: "Roofing PM", section: "Section B", status: "Completed", date: "Oct 14" },
    ],
  },
  {
    // Values on this one follow the details screen design
    id: "340-clark-st",
    name: "340 Clark St",
    address: "340 North Clark Street, Chicago",
    areaSqFt: 12100,
    warrantyStatus: "active",
    openLeaks: 0,
    imageUrl: unsplash("photo-1653951619647-311fdd1a5bb5", 800),
    roofImageUrl: ROOF_IMAGE,
    sections: [
      { name: "Section A", areaSqFt: 5200, warranty: { status: "active", year: 2031 }, leaks: 0 },
      { name: "Section B", areaSqFt: 6900, warranty: { status: "active", year: 2029 }, leaks: 1 },
    ],
    activity: [
      { id: "RPM-00112", type: "Roofing PM", section: "Section A", status: "New", date: "Nov 7" },
      { id: "L-00131", type: "Leak", section: "Section A", status: "Completed", date: "Oct 28" },
    ],
  },
  {
    id: "wicker-park-annex",
    name: "Wicker Park Annex",
    address: "1620 N Milwaukee Ave, Chicago",
    areaSqFt: 5600,
    warrantyStatus: "expiring",
    openLeaks: 1,
    imageUrl: unsplash("photo-1638973140785-3b918e290682", 800),
    roofImageUrl: ROOF_IMAGE,
    sections: [
      { name: "Section A", areaSqFt: 5600, warranty: { status: "expiring", year: 2027 }, leaks: 1 },
    ],
    activity: [
      { id: "L-00139", type: "Leak", section: "Section A", status: "New", date: "Nov 19" },
    ],
  },
];

export const getBuildingById = (id: string) =>
  BUILDINGS.find((building) => building.id === id);
