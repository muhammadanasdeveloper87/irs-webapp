import data from "./reportLeakData.json";

export type Severity = "" | "Dripping" | "Active leak" | "Standing water" | "Not sure";

export interface LeakPhoto {
  id: string;
  name: string;
  url: string | null; // null = dummy photo with no preview
  file: File | null;
}

export interface LeakReportForm {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  building: string;
  section: string;
  description: string;
  severity: Severity;
  photos: LeakPhoto[];
}

export interface SubmittedLeak {
  reference: string;
  building: string;
  section: string;
  submittedAt: string;
}

let nextReference = data.firstReferenceNumber;

/**
 * Dummy "server". Replace the body with your API call.
 * Throw an error when the request fails, so the form shows the error message.
 */
export async function submitLeakReport(
  report: LeakReportForm,
): Promise<SubmittedLeak> {
  await new Promise((resolve) => setTimeout(resolve, 1200));

  return {
    reference: `L-${String(nextReference++).padStart(5, "0")}`,
    building: report.building,
    section: report.section,
    submittedAt: new Date().toISOString(),
  };
}