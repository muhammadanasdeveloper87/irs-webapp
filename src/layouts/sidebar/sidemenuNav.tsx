import React from "react";
import {
  HiOutlineSquares2X2,
  HiOutlineBriefcase,
  HiOutlineCheckCircle,
  HiOutlineBuildingOffice2,
  HiOutlineUserGroup,
} from "react-icons/hi2";
import { FaHelmetSafety } from "react-icons/fa6";
import { MdOutlineDashboard } from "react-icons/md";
import { PiSuitcase, PiSuitcaseBold } from "react-icons/pi";
import { LuBuilding2, LuHardHat, LuRepeat, LuWind } from "react-icons/lu";
import { FiLayers, FiUsers } from "react-icons/fi";
import { SlLayers } from "react-icons/sl";
import { BiLayer } from "react-icons/bi";

export interface NavItem {
  label: string;
  icon: React.ReactNode;
  url: string;
  badge?: number;
}

export const navData: NavItem[] = [
  {
    label: "Dashboard",
    icon: <MdOutlineDashboard className="size-5" />,
    url: "/dashboard",
  },
  {
    label: "Jobs",
    icon: <PiSuitcaseBold className="size-5" />,
    url: "/jobs",
  },
  {
    label: "Approvals",
    icon: <HiOutlineCheckCircle className="size-5" />,
    url: "/approvals",
    // badge: 3,
  },
  {
    label: "Buildings",
    icon: <LuBuilding2 className="size-5" />,
    url: "/buildings",
  },
  {
    label: "Clients",
    icon: <FiUsers className="size-5" />,
    url: "/clients",
  },
  {
    label: "Team",
    icon: <LuHardHat className="size-5" />,
    url: "/team",
  },
];

export const administrationNavData: NavItem[] = [
  {
    label: "Roof Sections",
    icon: <FiLayers  className="size-5" />,
    url: "/roof-sections",
  },
  {
    label: "HVAC Units",
    icon: <LuWind className="size-5" />,
    url: "/hvac-units",
  },
  {
    label: "HVAC Schedules",
    icon: <LuRepeat className="size-5" />,
    url: "/hvac-schedules",
  },
  {
    label: "Budget Planning",
    icon: <FiLayers className="size-5" />,
    url: "/budget-planning",
  },
];
