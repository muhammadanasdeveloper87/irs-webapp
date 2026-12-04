// export interface QuickCreateFormInputs {
//   type: "Leak" | "Roofing PM" | "HVAC PM" | "Custom";
//   location: string;
//   client: string;
//   description: string;
// }

export interface QuickCreateFormInputs {
  type: string;
  projectName: string;
  buildingId: string;
  client: string;
  notes: { text: string }[];
  photos: File[];
}