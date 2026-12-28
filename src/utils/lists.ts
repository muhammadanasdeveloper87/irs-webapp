export interface JobAssigned {
  name: string;
  initials: string;
  color?: string;
}

export interface JobDiaryItem {
  text: string;
  time: string;
  color?: string;
}

export interface JobItem {
  reference: string;
  type: string;
  location: string;
  assigned: JobAssigned[];
  status: "New" | "In Progress" | "Needs Approval" | "Completed" | "Cancelled By Worker";
  updated: string;
  date: string;
  reporter: string;
  reporterRole: string;
  reporterInitials: string;
  client: string;
  description: string;
  workNote: string;
  diary: JobDiaryItem[];
}

export const initialJobs: JobItem[] = [
  {
    reference: "L-00152",
    type: "Leak",
    location: "Harbor Bistro · Section B",
    assigned: [
      { name: "Alex Morgan", initials: "AM", color: "brand" }
    ],
    status: "New",
    updated: "2 min ago",
    date: "Nov 18, 5:40 AM",
    reporter: "Maria Lopez",
    reporterRole: "Custodian · Today, 5:40 AM",
    reporterInitials: "ML",
    client: "Harbor Group",
    description: "Active water dripping from ceiling corner above freezer unit.",
    workNote: "Inspected attic space above freezer; detected roof seam puncture.",
    diary: [
      { text: "System assigned Alex Morgan", time: "Today, 5:42 AM", color: "brand" },
      { text: "Maria Lopez created leak L-00152", time: "Today, 5:40 AM", color: "slate" },
    ]
  },
  {
    reference: "L-00147",
    type: "Leak",
    location: "Harbor Bistro · Section B",
    assigned: [
      { name: "Alex Morgan", initials: "AM", color: "brand" },
      { name: "Dana Kim", initials: "DK", color: "violet" }
    ],
    status: "In Progress",
    updated: "Today",
    date: "Reported Nov 5",
    reporter: "Maria Lopez",
    reporterRole: "Custodian · Nov 5, 2:47 PM",
    reporterInitials: "ML",
    client: "Harbor Group",
    description: "Water staining spreading across the dining-room ceiling near the kitchen wall, worse after rain.",
    workNote: "Traced leak to failed flashing at parapet. Temporary patch applied, full repair scheduled.",
    diary: [
      { text: "Alex Morgan completed checklist item 4", time: "Today, 11:20 AM", color: "emerald" },
      { text: "Dana Kim set status New → In Progress", time: "Nov 6, 9:14 AM", color: "amber" },
      { text: "System assigned Alex Morgan, Dana Kim", time: "Nov 5, 4:02 PM", color: "brand" },
      { text: "Maria Lopez created leak L-00147", time: "Nov 5, 2:47 PM", color: "slate" }
    ]
  },
  {
    reference: "RPM-00112",
    type: "Roofing PM",
    location: "340 Clark St · Section A",
    assigned: [
      { name: "John Rivera", initials: "JR", color: "amber" }
    ],
    status: "New",
    updated: "Yesterday",
    date: "Reported Nov 16",
    reporter: "Clark Building Ops",
    reporterRole: "Facility Mgr · Nov 16, 10:15 AM",
    reporterInitials: "CB",
    client: "Clark Properties",
    description: "Quarterly preventative maintenance scheduled for Section A roof surface and drainage scuppers.",
    workNote: "Pending technician dispatch. Surface inspection scheduled.",
    diary: [
      { text: "System assigned John Rivera", time: "Nov 16, 10:30 AM", color: "brand" },
      { text: "Clark Building Ops generated scheduled PM", time: "Nov 16, 10:15 AM", color: "slate" }
    ]
  },
  {
    reference: "L-00139",
    type: "Leak",
    location: "Harbor Bistro · Section C",
    assigned: [
      { name: "Dana Kim", initials: "DK", color: "violet" }
    ],
    status: "Needs Approval",
    updated: "2 days ago",
    date: "Reported Nov 15",
    reporter: "Maria Lopez",
    reporterRole: "Custodian · Nov 15, 8:20 AM",
    reporterInitials: "ML",
    client: "Harbor Group",
    description: "Slow seep observed near structural joint in Section C dry storage area.",
    workNote: "Estimate submitted for elastomeric membrane replacement. Awaiting client authorization.",
    diary: [
      { text: "Dana Kim requested client budget approval", time: "Nov 16, 1:00 PM", color: "rose" },
      { text: "System assigned Dana Kim", time: "Nov 15, 8:30 AM", color: "brand" }
    ]
  },
  {
    reference: "HPM-00089",
    type: "HVAC PM",
    location: "340 Clark St · Rooftop unit 2",
    assigned: [
      { name: "Alex Morgan", initials: "AM", color: "brand" }
    ],
    status: "Completed",
    updated: "3 hr ago",
    date: "Reported Nov 17",
    reporter: "Clark Building Ops",
    reporterRole: "Facility Mgr · Nov 17, 9:00 AM",
    reporterInitials: "CB",
    client: "Clark Properties",
    description: "Seasonal filter change, compressor belt check, and refrigerant level diagnostics for RTU-2.",
    workNote: "All filters replaced. Coil cleaned. Operating at full nominal pressure.",
    diary: [
      { text: "Alex Morgan marked job as Completed", time: "Today, 2:30 AM", color: "emerald" },
      { text: "Alex Morgan signed off checklist", time: "Today, 2:00 AM", color: "emerald" }
    ]
  },
  {
    reference: "CUS-00006",
    type: "Custom",
    location: "Replace gutter at loading dock",
    assigned: [
      { name: "Alex Morgan", initials: "AM", color: "brand" },
      { name: "Dana Kim", initials: "DK", color: "violet" }
    ],
    status: "In Progress",
    updated: "Nov 10",
    date: "Reported Nov 10",
    reporter: "Dock Logistics Sup",
    reporterRole: "Ops lead · Nov 10, 11:00 AM",
    reporterInitials: "DL",
    client: "Harbor Group",
    description: "Damaged aluminum box gutter from freight truck impact. Requires custom 30ft replacement run.",
    workNote: "Materials fabricated. Bracket installation ongoing.",
    diary: [
      { text: "Alex Morgan logged bracket mounting complete", time: "Nov 12, 4:10 PM", color: "amber" },
      { text: "System assigned Alex Morgan, Dana Kim", time: "Nov 10, 11:30 AM", color: "brand" }
    ]
  },
  {
    reference: "L-00131",
    type: "Leak",
    location: "340 Clark St · Section A",
    assigned: [
      { name: "John Rivera", initials: "JR", color: "amber" }
    ],
    status: "Completed",
    updated: "Nov 1",
    date: "Reported Nov 1",
    reporter: "Clark Building Ops",
    reporterRole: "Facility Mgr · Nov 1, 8:00 AM",
    reporterInitials: "CB",
    client: "Clark Properties",
    description: "Skylight perimeter seal deterioration producing minor ponding during heavy rainfall.",
    workNote: "High-grade silicone seal applied around all four perimeter edges. Water test verified leak-free.",
    diary: [
      { text: "John Rivera completed water test", time: "Nov 2, 3:30 PM", color: "emerald" },
      { text: "Status updated to Completed", time: "Nov 2, 3:45 PM", color: "emerald" }
    ]
  }
];

export const jobTypes = ["Leak", "Roofing PM", "HVAC PM", "Custom"] as const;
export const jobStatuses = ["New", "In Progress", "Needs Approval", "Completed"] as const;

export const jobMetadata = {
  countsByType: {
    All: 48,
    Leak: 21,
    "Roofing PM": 14,
    "HVAC PM": 9,
    Custom: 4,
  },
};
