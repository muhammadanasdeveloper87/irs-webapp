"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { Plus_Jakarta_Sans } from "next/font/google";
import { FiSearch } from "react-icons/fi";
// Check these four paths against your project
import DynamicTabs from "@/client-portal/components/DynamicTabs/DynamicTabs";
import DynamicTable from "@/client-portal/components/DynamicTable/DynamicTable";
import InputFields from "@/client-portal/components/InputFields";
import SelectFields from "@/client-portal/components/SelectFields";
import Card from "@/client-portal/components/card/Card";
import LeakStatusBadge from "@/client-portal/components/leaks/LeakStatusBadge";
import { LEAKS, Leak, LeakStatus } from "@/client-portal/data/leaks";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

const ROWS_PER_PAGE = 6;
const STATUSES: LeakStatus[] = ["New", "In Progress", "Completed"];

interface LeakFilters {
  search: string;
  building: string;
  section: string;
  status: string;
  date: string;
}

const unique = (values: string[]) => Array.from(new Set(values));
const BUILDING_OPTIONS = unique(LEAKS.map((l) => l.building));
const SECTION_OPTIONS = unique(LEAKS.map((l) => l.section)).sort();
// Month of the reported date, e.g. "Nov"
const DATE_OPTIONS = unique(LEAKS.map((l) => l.reported.split(" ")[0]));

/** Makes the whole table cell open the leak */
function CellLink({
  id,
  primary = false,
  children,
}: {
  id: string;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={`/client/leaks/${id}`}
      // Only one link per row is reachable by keyboard and screen readers
      tabIndex={primary ? undefined : -1}
      aria-hidden={primary ? undefined : true}
      className="block after:absolute after:inset-0"
    >
      {children}
    </Link>
  );
}

const toTableRow = (leak: Leak) => ({
  ...leak,
  referenceDisplay: (
    <CellLink id={leak.id} primary>
      <span className="whitespace-nowrap font-extrabold text-[#12202b]">{leak.id}</span>
    </CellLink>
  ),
  locationDisplay: (
    <CellLink id={leak.id}>
      <span className="whitespace-normal font-semibold text-[#12202b]">
        {leak.building} · {leak.section}
        {/* The Reported column is hidden on phones */}
        <span className="block text-xs font-medium text-[#6b7a8a] sm:hidden">
          Reported {leak.reported}
        </span>
      </span>
    </CellLink>
  ),
  reportedDisplay: (
    <CellLink id={leak.id}>
      <span className="text-[#6b7a8a]">{leak.reported}</span>
    </CellLink>
  ),
  statusDisplay: (
    <CellLink id={leak.id}>
      <LeakStatusBadge status={leak.status} />
    </CellLink>
  ),
  updatedDisplay: (
    <CellLink id={leak.id}>
      <span className="text-[#6b7a8a]">{leak.updated}</span>
    </CellLink>
  ),
});

// Styles DynamicTable from outside, so the shared component stays unchanged
const TABLE_STYLES = [
  // table box
  "[&>div>div:first-child]:!rounded-3xl [&>div>div:first-child]:!border-0 [&>div>div:first-child]:!max-h-none [&>div>div:first-child]:!shadow-[0_6px_20px_rgba(30,60,100,0.07)]",
  // header
  "[&_thead]:!bg-[#f3f7fa] [&_thead_tr]:!border-0 [&_thead_tr]:!bg-[#f3f7fa]",
  "max-sm:[&_th]:!whitespace-normal [&_th]:!h-[38px] max-[359px]:[&_th]:!px-2 max-[359px]:[&_td]:!px-2 [&_th]:!px-3 [&_th]:!py-0 [&_th]:!text-[11px] [&_th]:!tracking-normal [&_th]:!text-[#6b7a8a] sm:[&_th]:!px-6",
  // cells
  "[&_td]:relative [&_td]:!h-14 [&_td]:!px-3 [&_td]:!py-4 [&_td]:!text-[13px] sm:[&_td]:!px-6",
  "[&_tbody>tr]:border-[#e6eef3]",
  // column widths on large screens
  "lg:[&_th:nth-child(1)]:w-[11.33%] lg:[&_th:nth-child(2)]:w-[48.67%] lg:[&_th:nth-child(3)]:w-[12.17%] lg:[&_th:nth-child(4)]:w-[13.83%]",
  // phones: hide Reported and Updated
  "max-sm:[&_th:nth-child(3)]:hidden max-sm:[&_td:nth-child(3)]:hidden max-sm:[&_th:nth-child(5)]:hidden max-sm:[&_td:nth-child(5)]:hidden",
].join(" ");

// Styles SelectFields from outside
const SELECT_STYLES =
  "min-w-0 [&_select]:!h-11 [&_select]:!w-full [&_select]:!min-w-0 [&_select]:!rounded-xl [&_select]:!border-[#e2ebf1] [&_select]:!pl-3.5 [&_select]:!text-xs [&_select]:!font-semibold [&_select]:!text-[#5f6f7e] [&_svg]:!text-[#5f6f7e]";

export default function LeaksPage() {
  const [page, setPage] = useState(0);

  const filters = useForm<LeakFilters>({
    defaultValues: { search: "", building: "", section: "", status: "", date: "" },
  });
  const values = useWatch({ control: filters.control });

  // Go back to the first page whenever a filter changes
  const { watch } = filters;
  useEffect(() => {
    const subscription = watch(() => setPage(0));
    return () => subscription.unsubscribe();
  }, [watch]);

  const search = (values.search ?? "").trim().toLowerCase();
  const filtered = LEAKS.filter(
    (leak) =>
      leak.id.toLowerCase().includes(search) &&
      (!values.building || leak.building === values.building) &&
      (!values.section || leak.section === values.section) &&
      (!values.status || leak.status === values.status) &&
      (!values.date || leak.reported.startsWith(`${values.date} `)),
  );

  const renderTabContent = (rows: Leak[]) => {
    const tableData = rows.map(toTableRow);

    return (
      <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
        <Card className="!rounded-[20px] p-3.5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:flex">
            <InputFields
              fieldName="search"
              control={filters.control}
              variant="auth"
              leftIcon={FiSearch}
              placeholder="Search by reference"
              aria-label="Search by reference"
              className="col-span-full min-w-0 xl:flex-1 [&_input]:!h-11 [&_input]:!rounded-xl lg:[&_input]:!text-[13px]"
            />
            <SelectFields
              label="Building"
              fieldName="building"
              control={filters.control}
              variant="filter"
              placeholder="Building"
              options={BUILDING_OPTIONS}
              className={`${SELECT_STYLES} xl:w-[104px]`}
            />
            <SelectFields
              label="Section"
              fieldName="section"
              control={filters.control}
              variant="filter"
              placeholder="Section"
              options={SECTION_OPTIONS}
              className={`${SELECT_STYLES} xl:w-[102px]`}
            />
            <SelectFields
              label="Status"
              fieldName="status"
              control={filters.control}
              variant="filter"
              placeholder="Status"
              options={STATUSES}
              className={`${SELECT_STYLES} xl:w-[94px]`}
            />
            <SelectFields
              label="Date"
              fieldName="date"
              control={filters.control}
              variant="filter"
              placeholder="Date"
              options={DATE_OPTIONS}
              className={`${SELECT_STYLES} xl:w-[84px]`}
            />
          </div>
        </Card>

        <div className={`w-full min-w-0 ${TABLE_STYLES}`}>
          <DynamicTable
            tableHeader={["REFERENCE", "BUILDING · SECTION", "REPORTED", "STATUS", "UPDATED"]}
            verifyParam={["referenceDisplay", "locationDisplay", "reportedDisplay", "statusDisplay", "updatedDisplay"]}
            data={tableData.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE)}
            count={rows.length}
            page={page}
            rowsPerPage={ROWS_PER_PAGE}
            onPageChange={setPage}
            fetchList={() => rows}
            itemLabel="leaks"
          />
          {rows.length === 0 && (
            <p role="status" className="py-6 text-center text-sm text-[#6b7a8a]">
              No leaks match your search or filters.
            </p>
          )}
        </div>
      </div>
    );
  };

  const tabsConfig = [
    { title: "All", count: LEAKS.length, component: renderTabContent(filtered) },
    ...STATUSES.map((status) => ({
      title: status,
      count: LEAKS.filter((leak) => leak.status === status).length,
      component: renderTabContent(filtered.filter((leak) => leak.status === status)),
    })),
  ];

  return (
    <div className={`${jakarta.className} min-w-0 antialiased`}>
      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}
