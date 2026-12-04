"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { FiSearch } from "react-icons/fi";
// Check these four paths against your project
import DynamicTabs from "@/client-portal/components/DynamicTabs/DynamicTabs";
import DynamicTable from "@/client-portal/components/DynamicTable/DynamicTable";
import InputFields from "@/client-portal/components/InputFields";
import SelectFields from "@/client-portal/components/SelectFields";
import Card from "@/client-portal/components/card/Card";

const ROWS_PER_PAGE = 6;
const STATUSES = ["New", "In Progress", "Completed"] as const;

interface ListFilters {
  search: string;
  building: string;
  section: string;
  status: string;
  date: string;
}

export interface RoofingPmRow {
  id: string;
  building: string;
  section: string;
  inspector: string;
  /** e.g. "Nov 7, 2026" */
  date: string;
  status: (typeof STATUSES)[number];
}

const unique = (values: string[]) => Array.from(new Set(values));

/** Makes the whole table cell open the record */
function CellLink({
  href,
  primary = false,
  children,
}: {
  href: string;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      // Only one link per row is reachable by keyboard and screen readers
      tabIndex={primary ? undefined : -1}
      aria-hidden={primary ? undefined : true}
      className="block after:absolute after:inset-0"
    >
      {children}
    </Link>
  );
}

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
  "lg:[&_th:nth-child(1)]:w-[12.17%] lg:[&_th:nth-child(2)]:w-[44.5%] lg:[&_th:nth-child(3)]:w-[13.83%] lg:[&_th:nth-child(4)]:w-[13%]",
  // phones: hide Inspector and Inspection date
  "max-sm:[&_th:nth-child(3)]:hidden max-sm:[&_td:nth-child(3)]:hidden max-sm:[&_th:nth-child(4)]:hidden max-sm:[&_td:nth-child(4)]:hidden",
].join(" ");

// Styles SelectFields from outside
const SELECT_STYLES =
  "min-w-0 [&_select]:!h-11 [&_select]:!w-full [&_select]:!min-w-0 [&_select]:!rounded-xl [&_select]:!border-[#e2ebf1] [&_select]:!pl-3.5 [&_select]:!text-xs [&_select]:!font-semibold [&_select]:!text-[#5f6f7e] [&_svg]:!text-[#5f6f7e]";

export default function RoofingPmList({
  records,
  renderStatus,
}: {
  records: RoofingPmRow[];
  renderStatus: (status: RoofingPmRow["status"]) => React.ReactNode;
}) {
  const [page, setPage] = useState(0);

  const filters = useForm<ListFilters>({
    defaultValues: { search: "", building: "", section: "", status: "", date: "" },
  });
  const values = useWatch({ control: filters.control });

  // Go back to the first page whenever a filter changes
  const { watch } = filters;
  useEffect(() => {
    const subscription = watch(() => setPage(0));
    return () => subscription.unsubscribe();
  }, [watch]);

  const buildingOptions = unique(records.map((r) => r.building));
  const sectionOptions = unique(records.map((r) => r.section)).sort();
  // Month of the inspection date, e.g. "Nov"
  const dateOptions = unique(records.map((r) => r.date.split(" ")[0]));

  const search = (values.search ?? "").trim().toLowerCase();
  const filtered = records.filter(
    (r) =>
      r.id.toLowerCase().includes(search) &&
      (!values.building || r.building === values.building) &&
      (!values.section || r.section === values.section) &&
      (!values.status || r.status === values.status) &&
      (!values.date || r.date.startsWith(`${values.date} `)),
  );

  const toTableRow = (r: RoofingPmRow) => {
    const href = `/client/roofing-pms/${r.id}`;
    return {
      ...r,
      numberDisplay: (
        <CellLink href={href} primary>
          <span className="whitespace-nowrap font-extrabold text-[#12202b]">{r.id}</span>
        </CellLink>
      ),
      locationDisplay: (
        <CellLink href={href}>
          <span className="whitespace-normal font-semibold text-[#12202b]">
            {r.building} · {r.section}
            {/* Inspector and date columns are hidden on phones */}
            <span className="block text-xs font-medium text-[#6b7a8a] sm:hidden">
              {r.inspector}
              <span className="block whitespace-nowrap">{r.date}</span>
            </span>
          </span>
        </CellLink>
      ),
      inspectorDisplay: (
        <CellLink href={href}>
          <span className="font-semibold text-[#12202b]">{r.inspector}</span>
        </CellLink>
      ),
      dateDisplay: (
        <CellLink href={href}>
          <span className="text-[#6b7a8a]">{r.date}</span>
        </CellLink>
      ),
      statusDisplay: <CellLink href={href}>{renderStatus(r.status)}</CellLink>,
    };
  };

  const renderTabContent = (rows: RoofingPmRow[]) => {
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
              options={buildingOptions}
              className={`${SELECT_STYLES} xl:w-[104px]`}
            />
            <SelectFields
              label="Section"
              fieldName="section"
              control={filters.control}
              variant="filter"
              placeholder="Section"
              options={sectionOptions}
              className={`${SELECT_STYLES} xl:w-[102px]`}
            />
            <SelectFields
              label="Status"
              fieldName="status"
              control={filters.control}
              variant="filter"
              placeholder="Status"
              options={[...STATUSES]}
              className={`${SELECT_STYLES} xl:w-[94px]`}
            />
            <SelectFields
              label="Date"
              fieldName="date"
              control={filters.control}
              variant="filter"
              placeholder="Date"
              options={dateOptions}
              className={`${SELECT_STYLES} xl:w-[84px]`}
            />
          </div>
        </Card>

        <div className={`w-full min-w-0 ${TABLE_STYLES}`}>
          <DynamicTable
            tableHeader={["PM NUMBER", "BUILDING · SECTION", "INSPECTOR", "INSPECTION DATE", "STATUS"]}
            verifyParam={["numberDisplay", "locationDisplay", "inspectorDisplay", "dateDisplay", "statusDisplay"]}
            data={tableData.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE)}
            count={rows.length}
            page={page}
            rowsPerPage={ROWS_PER_PAGE}
            onPageChange={setPage}
            fetchList={() => rows}
            itemLabel="PMs"
          />
          {rows.length === 0 && (
            <p role="status" className="py-6 text-center text-sm text-[#6b7a8a]">
              No PMs match your search or filters.
            </p>
          )}
        </div>
      </div>
    );
  };

  const tabsConfig = [
    { title: "All", count: records.length, component: renderTabContent(filtered) },
    ...STATUSES.map((status) => ({
      title: status,
      count: records.filter((r) => r.status === status).length,
      component: renderTabContent(filtered.filter((r) => r.status === status)),
    })),
  ];

  return <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />;
}
