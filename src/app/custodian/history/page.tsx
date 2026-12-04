"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { useForm, useWatch } from "react-hook-form";
import { Plus_Jakarta_Sans } from "next/font/google";
import { FiSearch } from "react-icons/fi";
import {
  LuChevronRight,
  LuCircleCheck,
  LuClock,
  LuDroplets,
  LuFile,
  LuWrench,
} from "react-icons/lu";
// Same paths as your Leaks page
import DynamicTabs from "@/client-portal/components/DynamicTabs/DynamicTabs";
import DynamicTable from "@/client-portal/components/DynamicTable/DynamicTable";
import InputFields from "@/client-portal/components/InputFields";
import SelectFields from "@/client-portal/components/SelectFields";
import Card from "@/client-portal/components/card/Card";
import ActionButton from "@/client-portal/components/actionButton";
// Dummy data
import { reportData } from "@/custodian-portal/data/custodianReports";
import type { AuthUser } from "@/utils/authSession";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

const ROWS_PER_PAGE = 6;
const REPORT_LEAK_PATH = "/custodian/report-leak"; // keep the same as in HeaderNavbar

type ReportStatus = "Reported" | "In progress" | "Awaiting approval" | "Completed";

interface Report {
  id: string;
  type: string;
  description: string;
  section: string;
  submittedAt: string;
  status: ReportStatus;
  completedAt: string | null;
}

interface ReportFilters {
  search: string;
  section: string; // "" = all sections
  range: string; // "" = last 90 days
}

const REPORTS = reportData.reports as Report[];

const STATUS_STYLES: Record<
  ReportStatus,
  { icon: React.ElementType; tile: string; badge: string }
> = {
  Reported: {
    icon: LuDroplets,
    tile: "bg-[#dff1fb] text-[#0b94d8]",
    badge: "bg-[#f3f7fa] text-[#6b7a8a]",
  },
  "In progress": {
    icon: LuWrench,
    tile: "bg-[#dff1fb] text-[#0b94d8]",
    badge: "bg-[#dff1fb] text-[#0b94d8]",
  },
  "Awaiting approval": {
    icon: LuClock,
    tile: "bg-[#fff1d6] text-[#b86e00]",
    badge: "bg-[#fff1d6] text-[#b86e00]",
  },
  Completed: {
    icon: LuCircleCheck,
    tile: "bg-[#dcf6e8] text-[#0f8a4c]",
    badge: "bg-[#dcf6e8] text-[#0f8a4c]",
  },
};

const STATUSES = Object.keys(STATUS_STYLES) as ReportStatus[];

/* ---------- Dates ---------- */

const DAY_MS = 24 * 60 * 60 * 1000;
// Fixed "today" for the dummy data. With a real API, use Date.now() instead.
const AS_OF = new Date(reportData.asOf).getTime();
const DEFAULT_RANGE_DAYS = 90;
const RANGE_OPTIONS = ["Last 30 days", "All time"];
const RANGE_DAYS: Record<string, number> = {
  "Last 30 days": 30,
  "All time": Infinity,
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const formatTime = (iso: string) =>
  new Date(iso)
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    // Server and browser can use different spaces before AM/PM
    .replace(/ /g, " ");

const formatSubmitted = (iso: string) => `${formatDate(iso)} · ${formatTime(iso)}`;

/* ---------- Summary cards (calculated from the data) ---------- */

const countByStatus = (status: ReportStatus) =>
  REPORTS.filter((r) => r.status === status).length;

const firstReportTime = Math.min(
  ...REPORTS.map((r) => new Date(r.submittedAt).getTime()),
);
const sinceLabel = Number.isFinite(firstReportTime)
  ? `Since ${new Date(firstReportTime).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    })}`
  : "No reports yet";

const fixTimes = REPORTS.flatMap((r) =>
  r.completedAt
    ? [new Date(r.completedAt).getTime() - new Date(r.submittedAt).getTime()]
    : [],
);
const averageFixDays = fixTimes.length
  ? Math.round(fixTimes.reduce((sum, ms) => sum + ms, 0) / fixTimes.length / DAY_MS)
  : null;

const STATS = [
  {
    title: "Total reports",
    value: REPORTS.length,
    caption: sinceLabel,
    icon: LuFile,
    tile: "bg-[#e6f4fc] text-[#0b94d8]",
  },
  {
    title: "In progress",
    value: countByStatus("In progress"),
    caption: "Crew is on it",
    icon: LuWrench,
    tile: STATUS_STYLES["In progress"].tile,
  },
  {
    title: "Awaiting approval",
    value: countByStatus("Awaiting approval"),
    caption: "Waiting on IRS",
    icon: LuClock,
    tile: STATUS_STYLES["Awaiting approval"].tile,
  },
  {
    title: "Completed",
    value: countByStatus("Completed"),
    caption:
      averageFixDays === null
        ? "No completed reports yet"
        : `Avg. fix time ${averageFixDays} ${averageFixDays === 1 ? "day" : "days"}`,
    icon: LuCircleCheck,
    tile: STATUS_STYLES.Completed.tile,
  },
];

const SECTION_OPTIONS = Array.from(new Set(REPORTS.map((r) => r.section))).sort();

/* ---------- Table cells ---------- */

function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span
      className={`inline-flex h-[22px] items-center whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold ${STATUS_STYLES[status].badge}`}
    >
      {status}
    </span>
  );
}

const toTableRow = (report: Report) => {
  const { icon: Icon, tile } = STATUS_STYLES[report.status];

  return {
    ...report,
    reportDisplay: (
      <span className="flex items-center gap-3 whitespace-normal text-left">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tile}`}>
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-bold leading-5 text-[#12202b]">
            {report.id} · {report.type}
          </span>
          <span className="block text-[13px] font-medium leading-[18px] text-[#6b7a8a]">
            {report.description}
          </span>
          {/* Replaces the hidden columns on phones and tablets */}
          <span className="mt-1 block text-xs font-medium text-[#6b7a8a] lg:hidden">
            {report.section} · {formatSubmitted(report.submittedAt)}
          </span>
          <span className="mt-1.5 block sm:hidden">
            <StatusBadge status={report.status} />
          </span>
        </span>
      </span>
    ),
    sectionDisplay: (
      <span className="whitespace-nowrap font-bold text-[#12202b]">
        {report.section}
      </span>
    ),
    submittedDisplay: (
      <span className="whitespace-nowrap font-medium text-[#6b7a8a]">
        {formatSubmitted(report.submittedAt)}
      </span>
    ),
    statusDisplay: <StatusBadge status={report.status} />,
    arrowDisplay: (
      <LuChevronRight className="ml-auto size-4 text-[#98a5b3]" aria-hidden />
    ),
  };
};

/* ---------- Styles applied from outside, so shared components stay unchanged ---------- */

const TABLE_STYLES = [
  // table box
  "[&>div>div:first-child]:!rounded-3xl [&>div>div:first-child]:!border-0 [&>div>div:first-child]:!max-h-none [&>div>div:first-child]:!bg-white [&>div>div:first-child]:!shadow-[0_6px_20px_rgba(30,60,100,0.07)]",
  // header
  "[&_thead]:!bg-[#f3f7fa] [&_thead_tr]:!border-0 [&_thead_tr]:!bg-[#f3f7fa]",
  "[&_th]:!h-[38px] [&_th]:!px-3 [&_th]:!py-0 [&_th]:!text-left [&_th]:!text-[11px] [&_th]:!font-bold [&_th]:!tracking-normal [&_th]:!text-[#6b7a8a] sm:[&_th]:!px-6",
  // cells
  "[&_td]:!h-[72px] [&_td]:!px-3 [&_td]:!py-3.5 [&_td]:!text-left [&_td]:!text-[13px] sm:[&_td]:!px-6",
  "[&_tbody>tr]:border-[#e3ebf2]",
  // arrow column
  "[&_th:nth-child(5)]:w-12 [&_td:nth-child(5)]:!pl-0",
  // column widths on large screens
  "lg:[&_th:nth-child(1)]:w-[50.83%] lg:[&_th:nth-child(2)]:w-[12.17%] lg:[&_th:nth-child(3)]:w-[17.17%] lg:[&_th:nth-child(4)]:w-[13.33%]",
  // below lg: hide Section and Submitted
  "max-lg:[&_th:nth-child(2)]:hidden max-lg:[&_td:nth-child(2)]:hidden max-lg:[&_th:nth-child(3)]:hidden max-lg:[&_td:nth-child(3)]:hidden",
  // phones: also hide Status (the badge moves under the description)
  "max-sm:[&_th:nth-child(4)]:hidden max-sm:[&_td:nth-child(4)]:hidden",
].join(" ");

const SELECT_STYLES =
  "min-w-0 [&_select]:!h-11 [&_select]:!w-full [&_select]:!min-w-0 [&_select]:!rounded-xl [&_select]:!border-[#e3ebf2] [&_select]:!bg-white [&_select]:!pl-3.5 [&_select]:!text-xs [&_select]:!font-semibold [&_select]:!text-[#5f6f7e] [&_svg]:!text-[#5f6f7e]";

/* ---------- Page ---------- */

export default function HistoryPage() {
  const router = useRouter();
  const [page, setPage] = useState(0);
  const user = useSelector(
    (state: { auth: { user: AuthUser | null } }) => state.auth.user,
  );
  const merchantName = user?.name || reportData.merchantName;

  const filters = useForm<ReportFilters>({
    defaultValues: { search: "", section: "", range: "" },
  });
  const values = useWatch({ control: filters.control });

  // Go back to the first page whenever a filter changes
  const { watch } = filters;
  useEffect(() => {
    const subscription = watch(() => setPage(0));
    return () => subscription.unsubscribe();
  }, [watch]);

  const search = (values.search ?? "").trim().toLowerCase();
  const rangeDays = RANGE_DAYS[values.range ?? ""] ?? DEFAULT_RANGE_DAYS;

  const filtered = REPORTS.filter(
    (report) =>
      `${report.id} ${report.description}`.toLowerCase().includes(search) &&
      (!values.section || report.section === values.section) &&
      AS_OF - new Date(report.submittedAt).getTime() <= rangeDays * DAY_MS,
  );

  const renderTabContent = (rows: Report[]) => (
    <div className="mt-4 space-y-4 sm:mt-5 sm:space-y-5">
      {/* Filters */}
      <Card className="!rounded-3xl !border-0 !bg-white !p-3.5 !shadow-[0_6px_20px_rgba(30,60,100,0.07)]">
        <div className="grid grid-cols-2 gap-3 md:flex md:items-center">
          <InputFields
            fieldName="search"
            control={filters.control}
            variant="auth"
            leftIcon={FiSearch}
            placeholder="Search by reference or description"
            aria-label="Search by reference or description"
            className="col-span-full min-w-0 md:flex-1 [&_input]:!h-11 [&_input]:!rounded-xl [&_input]:!border-0 [&_input]:!bg-[#f3f7fa] lg:[&_input]:!text-[13px]"
          />
          <SelectFields
            label="Section"
            fieldName="section"
            control={filters.control}
            variant="filter"
            placeholder="Section: All"
            options={SECTION_OPTIONS}
            className={`${SELECT_STYLES} md:w-[132px] md:shrink-0 xl:w-[120px]`}
          />
          <SelectFields
            label="Date range"
            fieldName="range"
            control={filters.control}
            variant="filter"
            placeholder="Last 90 days"
            options={RANGE_OPTIONS}
            className={`${SELECT_STYLES} md:w-[140px] md:shrink-0 xl:w-[127px]`}
          />
        </div>
      </Card>

      {/* Table + pagination */}
      <div className={`w-full min-w-0 ${TABLE_STYLES}`}>
        <DynamicTable
          tableHeader={["REPORT", "SECTION", "SUBMITTED", "STATUS", ""]}
          verifyParam={[
            "reportDisplay",
            "sectionDisplay",
            "submittedDisplay",
            "statusDisplay",
            "arrowDisplay",
          ]}
          data={rows
            .slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE)
            .map(toTableRow)}
          count={rows.length}
          page={page}
          rowsPerPage={ROWS_PER_PAGE}
          onPageChange={setPage}
          fetchList={() => rows}
          itemLabel="reports"
        />
        {rows.length === 0 && (
          <p role="status" className="py-6 text-center text-sm text-[#6b7a8a]">
            No reports match your search or filters.
          </p>
        )}
      </div>
    </div>
  );

  const tabsConfig = [
    { title: "All", count: REPORTS.length, component: renderTabContent(filtered) },
    ...STATUSES.map((status) => ({
      title: status,
      count: countByStatus(status),
      component: renderTabContent(filtered.filter((r) => r.status === status)),
    })),
  ];

  return (
    <main
      className={`${jakarta.className} min-h-screen w-full min-w-0 bg-[#f0f5fa] px-4 pb-10 pt-6 antialiased sm:px-6 lg:px-10 lg:pb-12 lg:pt-[34px]`}
    >
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold leading-9 text-[#12202b] sm:text-[30px]">
            History
          </h1>
          <p className="mt-1.5 text-sm font-medium leading-5 text-[#6b7a8a]">
            Every leak you’ve reported for {merchantName}.
          </p>
        </div>
        <ActionButton
          type="button"
          onClick={() => router.push(REPORT_LEAK_PATH)}
          label="Report a leak"
          className="!flex !h-12 !w-full !shrink-0 !cursor-pointer !items-center !justify-center !rounded-full !border-0 !bg-[#007cba] !bg-none !p-0 !text-[15px] !font-bold !text-white !shadow-[0_6px_16px_rgba(0,124,186,0.22)] hover:!bg-[#006aa0] sm:!h-[52px] sm:!w-[140px]"
        />
      </div>

      {/* Summary cards */}
      <section
        aria-label="Report summary"
        className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-8 lg:grid-cols-4"
      >
        {STATS.map(({ title, value, caption, icon: Icon, tile }) => (
          <Card
            key={title}
            className="min-w-0 !rounded-[20px] !border-0 !bg-white !p-3.5 !shadow-[0_6px_20px_rgba(30,60,100,0.07)] sm:!rounded-3xl sm:!p-5"
          >
            <div className="flex items-center gap-2.5">
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tile}`}>
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <h2 className="text-xs font-bold leading-4 text-[#6b7a8a] sm:text-[13px]">
                {title}
              </h2>
            </div>
            <p className="mt-3 text-[28px] font-extrabold leading-10 text-[#12202b] sm:text-[34px]">
              {value}
            </p>
            <p className="mt-1 text-xs font-medium leading-4 text-[#6b7a8a] sm:mt-2.5">
              {caption}
            </p>
          </Card>
        ))}
      </section>

      {/* Status tabs */}
      <div className="mt-6 min-w-0 lg:mt-[35px]">
        <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
      </div>
    </main>
  );
}