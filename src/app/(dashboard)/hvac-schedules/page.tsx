"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { HiPlus, HiInformationCircle } from "react-icons/hi2";
import { LuWind } from "react-icons/lu";
import DynamicTabs from "@/components/DynamicTabs/DynamicTabs";
import FilterBar from "@/components/filterBar/filterBar";
import Card from "@/components/card/Card";
import SelectFields from "@/components/SelectFields";
import ModalButton from "@/components/modalButton/modalButton";
import ActionButton from "@/components/actionButton";
import DynamicTable from "@/components/DynamicTable/DynamicTable";
import HvacSchedulesForm from "@/components/form-components/HvacSchedulesForm";
import hvacSchedulesData from "@/data/hvacSchedules.json";
import hvacUnitsData from "@/data/hvacUnits.json";
import { HvacUnitItem } from "@/types/HvacUnits";
import {
  HvacScheduleItem,
  HvacScheduleFormInputs,
  HvacScheduleFilterInputs,
} from "@/types/HvacSchedules";

const ROWS_PER_PAGE = 7;

// Row = original item + pre-rendered cells for the table
type HvacScheduleRow = HvacScheduleItem & {
  unitCell: React.ReactNode;
  endDateCell: React.ReactNode;
  statusCell: React.ReactNode;
};

export default function HvacSchedulesPage() {
  // Main Data
  const [schedules, setSchedules] = useState<HvacScheduleItem[]>(
    hvacSchedulesData as HvacScheduleItem[]
  );

  // HVAC units (used for the form dropdown)
  // NOTE: swap this for shared state / API data when units are no longer local JSON
  const hvacUnits = hvacUnitsData as HvacUnitItem[];

  // Page States
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  // Modal States
  const [createOpen, setCreateOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] =
    useState<HvacScheduleItem | null>(null);

  // Filter Form
  const filters = useForm<HvacScheduleFilterInputs>({
    defaultValues: {
      frequency: "",
      status: "",
    },
  });

  const filterValues = useWatch({
    control: filters.control,
  });

  // Frequency Options
  const frequencyOptions = [
    { label: "Monthly", value: "Monthly" },
    { label: "Quarterly", value: "Quarterly" },
    { label: "Semiannual", value: "Semiannual" },
    { label: "Annual", value: "Annual" },
  ];

  // Status Options
  const statusOptions = [
    { label: "Active", value: "Active" },
    { label: "Stopped", value: "Stopped" },
  ];

  // Unit Options for Form (only non-archived units)
  const unitOptions = useMemo(
    () =>
      hvacUnits
        .filter((unit) => !unit.isArchived)
        .map((unit) => ({
          label: unit.unitName,
          value: unit.id,
        })),
    [hvacUnits]
  );

  // Search + Filter
  const filteredSchedules = useMemo(() => {
    return schedules.filter((schedule) => {
      const matchesFrequency =
        !filterValues.frequency ||
        schedule.frequency === filterValues.frequency;

      const matchesStatus =
        !filterValues.status || schedule.status === filterValues.status;

      const matchesQuery =
        !query ||
        schedule.unitName.toLowerCase().includes(query.toLowerCase());

      return matchesFrequency && matchesStatus && matchesQuery;
    });
  }, [schedules, filterValues.frequency, filterValues.status, query]);

  // Active / Stopped Records
  const activeSchedules = filteredSchedules.filter(
    (schedule) => schedule.status === "Active"
  );

  const stoppedSchedules = filteredSchedules.filter(
    (schedule) => schedule.status === "Stopped"
  );

  // Actual Counts (not affected by filters)
  const activeCount = schedules.filter(
    (schedule) => schedule.status === "Active"
  ).length;

  const stoppedCount = schedules.filter(
    (schedule) => schedule.status === "Stopped"
  ).length;

  // Reset Pagination When Filters Change
  useEffect(() => {
    setPage(0);
  }, [filterValues.frequency, filterValues.status]);

  // Open Edit Modal
  const handleEdit = (schedule: HvacScheduleItem) => {
    setEditingSchedule(schedule);
    setCreateOpen(true);
  };

  // Stop Schedule
  const handleStop = (schedule: HvacScheduleItem) => {
    setSchedules((prev) =>
      prev.map((item) =>
        item.id === schedule.id ? { ...item, status: "Stopped" } : item
      )
    );

    setPage(0);
  };

  // Resume Schedule
  const handleResume = (schedule: HvacScheduleItem) => {
    setSchedules((prev) =>
      prev.map((item) =>
        item.id === schedule.id ? { ...item, status: "Active" } : item
      )
    );

    setPage(0);
  };

  // Save New / Updated Schedule
  const handleFormSubmit = (form: HvacScheduleFormInputs) => {
    const selectedUnit = hvacUnits.find((unit) => unit.id === form.unitId);

    const newSchedule: HvacScheduleItem = {
      id: editingSchedule?.id || `HS-${Date.now()}`,
      unitId: form.unitId,
      unitName: selectedUnit?.unitName ?? editingSchedule?.unitName ?? "",
      frequency: form.frequency,
      nextVisit: form.nextVisit,
      endDate: form.endDate || null,
      status: editingSchedule?.status ?? "Active",
    };

    if (editingSchedule) {
      // Update Existing Schedule
      setSchedules((prev) =>
        prev.map((schedule) =>
          schedule.id === editingSchedule.id ? newSchedule : schedule
        )
      );
    } else {
      // Create New Schedule
      setSchedules((prev) => [newSchedule, ...prev]);
    }

    setCreateOpen(false);
    setEditingSchedule(null);
    setPage(0);
  };

  // Convert items into table rows with custom cells
  const toRows = (items: HvacScheduleItem[]): HvacScheduleRow[] =>
    items.map((schedule) => ({
      ...schedule,

      unitCell: (
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
            <LuWind className="size-4" />
          </span>
          <span className="font-bold text-slate-900">
            {schedule.unitName}
          </span>
        </div>
      ),

      endDateCell: (
        <span className="text-slate-500">
          {schedule.endDate ?? "No end date"}
        </span>
      ),

      statusCell:
        schedule.status === "Active" ? (
          <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
            Active
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
            Stopped
          </span>
        ),
    }));

  // Table Actions
  const ActionButtons = ({ id }: { id: HvacScheduleItem }) => {
    return (
      <div className="flex items-center gap-2">
        <ActionButton
          label="Edit"
          variant="secondary"
          className="rounded-full text-sm"
          onClick={() => handleEdit(id)}
        />

        {id.status === "Active" ? (
          <ActionButton
            label="Stop"
            variant="secondary"
            className="rounded-full text-sm text-red-600 border-red-200"
            onClick={() => handleStop(id)}
          />
        ) : (
          <ActionButton
            label="Resume"
            variant="secondary"
            className="rounded-full text-sm"
            onClick={() => handleResume(id)}
          />
        )}
      </div>
    );
  };

  const renderTabContent = (items: HvacScheduleItem[]) => {
    const rows = toRows(items);
    const start = rows.length === 0 ? 0 : page * ROWS_PER_PAGE + 1;
    const end = Math.min((page + 1) * ROWS_PER_PAGE, rows.length);

    return (
      <div className="space-y-6">
        <Card
          padding="p-0"
          className="border-0 shadow-none bg-transparent"
        >
          <FilterBar
            placeholder="Search by HVAC unit"
            value={query}
            handleChange={(value) => {
              setQuery(value);
              setPage(0);
            }}
          >
            <SelectFields label="Frequency" fieldName="frequency" control={filters.control} variant="filter" placeholder="Frequency" options={frequencyOptions} />
            <SelectFields label="Status" fieldName="status" control={filters.control} variant="filter" placeholder="Status" options={statusOptions} />
          </FilterBar>
        </Card>

        {/* HVAC Schedules Table */}
        <div className="mt-5">
          <DynamicTable
            tableHeader={[ "HVAC UNIT", "FREQUENCY", "NEXT VISIT", "END DATE", "STATUS" ]}
            verifyParam={[ "unitCell", "frequency", "nextVisit", "endDateCell", "statusCell" ]}
            data={rows.slice(
              page * ROWS_PER_PAGE,
              page * ROWS_PER_PAGE + ROWS_PER_PAGE
            )}
            Action={ActionButtons}
            count={rows.length}
            page={page}
            rowsPerPage={ROWS_PER_PAGE}
            onPageChange={setPage}
            fetchList={() => rows}
          />
        </div>
      </div>
    );
  };

  // Dynamic Tabs Configuration
  const tabsConfig = [
    {
      title: "Active",
      count: activeCount,
      component: renderTabContent(activeSchedules),
    },
    {
      title: "Stopped",
      count: stoppedCount,
      component: renderTabContent(stoppedSchedules),
    },
  ];

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            HVAC Recurring Schedules
          </h1>

          <p className="mt-1 text-sm text-slate-500 font-medium">
            Configure repeat PM visits, next visit and optional end date.
          </p>
        </div>

        {/* Create Schedule Modal */}
        <ModalButton
          open={createOpen}
          setOpen={setCreateOpen}
          title={
            editingSchedule
              ? "Edit HVAC Schedule"
              : "Create HVAC Schedule"
          }
          trigger={
            <ActionButton
              icon={<HiPlus className="size-4" />}
              label="Create schedule"
              className="shadow-md"
              onClick={() => setEditingSchedule(null)}
            />
          }
        >
          <HvacSchedulesForm
            initialSchedule={editingSchedule}
            unitOptions={unitOptions}
            isOpen={createOpen}
            onSubmit={handleFormSubmit}
            onCancel={() => setCreateOpen(false)}
          />
        </ModalButton>
      </div>

      {/* Info Banner */}
      <div className="flex items-center gap-3 rounded-2xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm font-medium text-slate-600">
        <HiInformationCircle className="size-5 shrink-0 text-sky-600" />
        <p>
          Prototype models recurring schedule settings; it does not
          automatically generate future jobs in the background.
        </p>
      </div>

      {/* Active / Stopped Tabs */}
      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}