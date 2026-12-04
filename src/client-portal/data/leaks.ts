// Dummy data. Replace with your API calls later.

export type LeakStatus = "New" | "In Progress" | "Completed";

export interface LeakNote {
  author: string;
  date: string;
  text: string;
  tone: "crew" | "irs" | "system";
}

export interface Leak {
  id: string;
  building: string;
  section: string;
  reported: string;
  updated: string;
  updatedDetail: string;
  status: LeakStatus;
  reporter: { name: string; role: string; time: string };
  crew: string;
  description: string;
  photos: string[];
  notes: LeakNote[];
}

const photo = (photoId: string) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=500&q=70`;

const PHOTOS = [
  photo("photo-1768677432858-b9a8608dd849"),
  photo("photo-1481253127861-534498168948"),
  photo("photo-1653951619647-311fdd1a5bb5"),
];

// id, building, section, reported, updated, status
type Row = [string, string, string, string, string, LeakStatus];

const ROWS: Row[] = [
  ["L-00152", "Harbor Bistro", "Section B", "Nov 12", "Today", "New"],
  ["L-00147", "Harbor Bistro", "Section B", "Nov 5", "Today", "In Progress"],
  ["L-00139", "Harbor Bistro", "Section C", "Nov 3", "Nov 10", "In Progress"],
  ["L-00131", "340 Clark St", "Section A", "Oct 28", "Nov 1", "Completed"],
  ["L-00122", "Wicker Park Annex", "Section A", "Oct 14", "Oct 20", "Completed"],
  ["L-00110", "340 Clark St", "Section B", "Sep 30", "Oct 6", "Completed"],
  ["L-00104", "Harbor Bistro", "Section A", "Sep 22", "Nov 24", "New"],
  ["L-00098", "Wicker Park Annex", "Section A", "Sep 15", "Nov 18", "In Progress"],
  ["L-00091", "340 Clark St", "Section A", "Sep 3", "Nov 12", "In Progress"],
  ["L-00084", "Harbor Bistro", "Section C", "Aug 25", "Sep 2", "Completed"],
  ["L-00077", "340 Clark St", "Section B", "Aug 11", "Aug 19", "Completed"],
  ["L-00069", "Harbor Bistro", "Section A", "Jul 29", "Aug 4", "Completed"],
  ["L-00061", "Wicker Park Annex", "Section A", "Jul 14", "Jul 21", "Completed"],
  ["L-00055", "Harbor Bistro", "Section B", "Jul 2", "Jul 9", "Completed"],
];

// Notes for the other leaks, based on their status
function defaultNotes(status: LeakStatus, reported: string, updated: string): LeakNote[] {
  const notes: LeakNote[] = [
    { author: "System", date: reported, text: "Report received and added to the team queue.", tone: "system" },
  ];
  if (status !== "New") {
    notes.unshift({ author: "IRS", date: reported, text: "Crew assigned to your report.", tone: "irs" });
  }
  if (status === "Completed") {
    notes.unshift({ author: "IRS crew", date: updated, text: "Repair completed.", tone: "crew" });
  }
  return notes;
}

export const LEAKS: Leak[] = ROWS.map(
  ([id, building, section, reported, updated, status]) => ({
    id,
    building,
    section,
    reported,
    updated,
    status,
    updatedDetail: updated,
    reporter: { name: "Maria Lopez", role: "Custodian", time: reported },
    crew: status === "New" ? "Not assigned yet" : "IRS Roofing team",
    description: "Water leak reported near this roof section.",
    photos: PHOTOS,
    notes: defaultNotes(status, reported, updated),
  }),
);

// L-00147 matches the details screen design
Object.assign(LEAKS.find((leak) => leak.id === "L-00147")!, {
  updatedDetail: "Today, 11:20 AM",
  reporter: { name: "Maria Lopez", role: "Custodian", time: "Nov 5, 2:47 PM" },
  description:
    "Water staining spreading across the dining-room ceiling near the kitchen wall, worse after rain.",
  notes: [
    { author: "IRS crew", date: "Nov 6", text: "Traced leak to failed flashing at parapet. Temporary patch applied, full repair scheduled.", tone: "crew" },
    { author: "IRS", date: "Nov 5", text: "Crew assigned to your report.", tone: "irs" },
    { author: "System", date: "Nov 5", text: "Report received and added to the team queue.", tone: "system" },
  ],
} satisfies Partial<Leak>);

export const getLeakById = (id: string) => LEAKS.find((leak) => leak.id === id);
