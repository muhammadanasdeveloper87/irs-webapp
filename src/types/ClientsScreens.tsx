import { LinkedBuilding } from "./BuildingsScreens";

export interface ClientItem {
  id: string;
  name: string;
  address: string;
  contact: string;
  phone: string;
  email: string;
  buildings: number;
  openJobs: number;
  services: string;
  portal: string;
  status: "Active" | "Archived";
  portalLogin?: {
    username: string;
    password: string;
    address: string;
    phone: string;
    clientInfo: string;
    buildings: string;
    roofing: boolean;
    hvac: boolean;
  };
  custodianLogin?: {
    username: string;
    password: string;
  };
  linkedBuildings?: LinkedBuilding[];
}

export interface AddClientInputs {
  name: string;
  contact: string;
  phone: string;
  email: string;
}