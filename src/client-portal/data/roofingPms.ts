// Dummy data. Replace with your API calls later.

export type PmStatus = "New" | "In Progress" | "Completed";

export interface PmFinding {
  title: string;
  /** Problem found. Leave out when there is none */
  issue?: string;
  note?: string;
}

export interface RoofingPm {
  id: string;
  building: string;
  section: string;
  inspector: string;
  date: string;
  status: PmStatus;
  weather: string;
  repairsMade: number;
  findings: PmFinding[];
  photos: string[];
  /** Total photos. `photos` holds only the previews shown */
  photoCount: number;
}

const photo = (photoId: string) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=400&q=70`;

const PHOTOS = [
  photo("photo-1768677432858-b9a8608dd849"),
  photo("photo-1481253127861-534498168948"),
  photo("photo-1653951619647-311fdd1a5bb5"),
  photo("photo-1638973140785-3b918e290682"),
  photo("photo-1462774603919-1d8087e62cad"),
];

const CHECKS = [
  "Membrane condition",
  "Flashing & seams",
  "Drains & scuppers",
  "Fasteners & attachment",
  "Rooftop equipment",
];

const noIssues = (): PmFinding[] => CHECKS.map((title) => ({ title }));

export const ROOFING_PMS: RoofingPm[] = [
  {
    // Matches the details screen design
    id: "RPM-00112",
    building: "340 Clark St",
    section: "Section A",
    inspector: "Jordan Ruiz",
    date: "Nov 7, 2026",
    status: "New",
    weather: "Clear, 58°F",
    repairsMade: 2,
    findings: [
      { title: "Membrane condition", issue: "Blistering", note: "Blistering across the north edge." },
      { title: "Flashing & seams", issue: "Separated", note: "Seam separation near parapet." },
      ...noIssues().slice(2),
    ],
    photos: PHOTOS,
    photoCount: 14,
  },
  {
    id: "RPM-00098",
    building: "340 Clark St",
    section: "Section B",
    inspector: "Jordan Ruiz",
    date: "Oct 20, 2026",
    status: "In Progress",
    weather: "Cloudy, 61°F",
    repairsMade: 1,
    findings: noIssues().map((finding) =>
      finding.title === "Drains & scuppers"
        ? { ...finding, issue: "Clogged", note: "Debris blocking the east drain." }
        : finding,
    ),
    photos: PHOTOS.slice(0, 4),
    photoCount: 4,
  },
  {
    id: "RPM-00071",
    building: "Harbor Bistro",
    section: "Section A",
    inspector: "Alex Morgan",
    date: "Aug 4, 2026",
    status: "Completed",
    weather: "Sunny, 82°F",
    repairsMade: 0,
    findings: noIssues(),
    photos: PHOTOS.slice(0, 3),
    photoCount: 3,
  },
  {
    id: "RPM-00042",
    building: "Wicker Park Annex",
    section: "Section A",
    inspector: "Alex Morgan",
    date: "May 2, 2026",
    status: "Completed",
    weather: "Clear, 64°F",
    repairsMade: 0,
    findings: noIssues(),
    photos: [],
    photoCount: 0,
  },
];

export const getRoofingPmById = (id: string) =>
  ROOFING_PMS.find((pm) => pm.id === id);
