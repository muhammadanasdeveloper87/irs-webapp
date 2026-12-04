"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { HiPlus } from "react-icons/hi2";
import { LuWind } from "react-icons/lu";
import DynamicTabs from "@/components/DynamicTabs/DynamicTabs";
import FilterBar from "@/components/filterBar/filterBar";
import Card from "@/components/card/Card";
import SelectFields from "@/components/SelectFields";
import ModalButton from "@/components/modalButton/modalButton";
import ActionButton from "@/components/actionButton";
import DynamicTable from "@/components/DynamicTable/DynamicTable";
import HvacUnitsForm from "@/components/form-components/HvacUnitsForm";
import hvacUnitsData from "@/data/hvacUnits.json";
import {
  HvacUnitItem,
  HvacUnitFormInputs,
  HvacUnitFilterInputs,
} from "@/types/HvacUnits";

const ROWS_PER_PAGE = 7;

// Row = original item + pre-rendered cells for the table
type HvacUnitRow = HvacUnitItem & {
  unitCell: React.ReactNode;
  furnaceCell: React.ReactNode;
  planCell: React.ReactNode;
  statusCell: React.ReactNode;
};

export default function HvacUnitsPage() {
  // Main Data
  const [hvacUnits, setHvacUnits] = useState<HvacUnitItem[]>(
    hvacUnitsData as HvacUnitItem[]
  );

  // Page States
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  // Modal States
  const [createOpen, setCreateOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<HvacUnitItem | null>(null);

  // Filter Form
  const filters = useForm<HvacUnitFilterInputs>({
    defaultValues: {
      building: "",
      plan: "",
    },
  });

  const filterValues = useWatch({
    control: filters.control,
  });

  // Unique Building Options
  const buildingOptions = useMemo(() => {
    const buildings = new Set(hvacUnits.map((unit) => unit.building));

    return Array.from(buildings).map((building) => ({
      label: building,
      value: building,
    }));
  }, [hvacUnits]);

  // Plan Options
  const planOptions = [
    { label: "Monthly", value: "Monthly" },
    { label: "Quarterly", value: "Quarterly" },
    { label: "Semiannual", value: "Semiannual" },
    { label: "Annual", value: "Annual" },
  ];

  // Search + Filter
  const filteredUnits = useMemo(() => {
    return hvacUnits.filter((unit) => {
      const matchesBuilding =
        !filterValues.building || unit.building === filterValues.building;

      const matchesPlan =
        !filterValues.plan || unit.maintenancePlan === filterValues.plan;

      const matchesQuery =
        !query ||
        `${unit.unitName} ${unit.building} ${unit.equipmentType}`
          .toLowerCase()
          .includes(query.toLowerCase());

      return matchesBuilding && matchesPlan && matchesQuery;
    });
  }, [hvacUnits, filterValues.building, filterValues.plan, query]);

  // Active / Archived Records
  const activeUnits = filteredUnits.filter((unit) => !unit.isArchived);
  const archivedUnits = filteredUnits.filter((unit) => unit.isArchived);

  // Actual Counts (not affected by filters)
  const activeCount = hvacUnits.filter((unit) => !unit.isArchived).length;
  const archivedCount = hvacUnits.filter((unit) => unit.isArchived).length;

  // Reset Pagination When Filters Change
  useEffect(() => {
    setPage(0);
  }, [filterValues.building, filterValues.plan]);

  // Open Edit Modal
  const handleEdit = (unit: HvacUnitItem) => {
    setEditingUnit(unit);
    setCreateOpen(true);
  };

  // Archive Unit
  const handleArchive = (unit: HvacUnitItem) => {
    setHvacUnits((prev) =>
      prev.map((item) =>
        item.id === unit.id ? { ...item, isArchived: true } : item
      )
    );

    setPage(0);
  };

  // Restore Unit
  const handleRestore = (unit: HvacUnitItem) => {
    setHvacUnits((prev) =>
      prev.map((item) =>
        item.id === unit.id ? { ...item, isArchived: false } : item
      )
    );

    setPage(0);
  };

  // Save New / Updated HVAC Unit
  const handleFormSubmit = (form: HvacUnitFormInputs) => {
    const newUnit: HvacUnitItem = {
      id: editingUnit?.id || `HU-${Date.now()}`,
      unitName: form.unitName,
      building: form.building,
      equipmentType: form.equipmentType,
      furnaceEfficiency: Number(form.furnaceType) || 0,
      maintenancePlan: form.maintenancePlan,
      isArchived: editingUnit?.isArchived ?? false,
    };

    if (editingUnit) {
      // Update Existing Unit
      setHvacUnits((prev) =>
        prev.map((unit) => (unit.id === editingUnit.id ? newUnit : unit))
      );
    } else {
      // Create New Unit
      setHvacUnits((prev) => [newUnit, ...prev]);
    }

    setCreateOpen(false);
    setEditingUnit(null);
    setPage(0);
  };

  // Convert items into table rows with custom cells
  const toRows = (units: HvacUnitItem[]): HvacUnitRow[] =>
    units.map((unit) => ({
      ...unit,

      unitCell: (
        <div className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
            <LuWind className="size-4" />
          </span>
          <span className="font-bold text-slate-900">{unit.unitName}</span>
        </div>
      ),

      furnaceCell: (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900">
            {unit.furnaceEfficiency}%
          </span>
          <div className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-sky-500"
              style={{ width: `${unit.furnaceEfficiency}%` }}
            />
          </div>
        </div>
      ),

      planCell: (
        <span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-600">
          {unit.maintenancePlan}
        </span>
      ),

      statusCell: unit.isArchived ? (
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
          Archived
        </span>
      ) : (
        <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
          Active
        </span>
      ),
    }));

  // Table Actions
  const ActionButtons = ({ id }: { id: HvacUnitItem }) => {
    return (
      <div className="flex items-center gap-2">
        <ActionButton
          label="Edit"
          variant="secondary"
          className="rounded-full text-sm"
          onClick={() => handleEdit(id)}
        />

        {id.isArchived ? (
          <ActionButton
            label="Restore"
            variant="secondary"
            className="rounded-full text-sm"
            onClick={() => handleRestore(id)}
          />
        ) : (
          <ActionButton
            label="Archive"
            variant="secondary"
            className="rounded-full text-sm"
            onClick={() => handleArchive(id)}
          />
        )}
      </div>
    );
  };

  const renderTabContent = (units: HvacUnitItem[]) => {
    const rows = toRows(units);

    return (
      <div className="space-y-6">
        <Card
          padding="p-0"
          className="border-0 shadow-none bg-transparent"
        >
          <FilterBar
            placeholder="Search units, buildings or equipment"
            value={query}
            handleChange={(value) => {
              setQuery(value);
              setPage(0);
            }}
          >
            <SelectFields label="Building" fieldName="building" control={filters.control} variant="filter" placeholder="Building" options={buildingOptions} />
            <SelectFields label="Plan" fieldName="plan" control={filters.control} variant="filter" placeholder="Plan" options={planOptions} />
          </FilterBar>
        </Card>

        {/* HVAC Units Table */}
        <div className="mt-5">
          <DynamicTable
            tableHeader={[ "UNIT", "BUILDING", "EQUIPMENT", "FURNACE", "PLAN", "STATUS" ]}
            verifyParam={[ "unitCell", "building", "equipmentType", "furnaceCell", "planCell", "statusCell" ]}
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

        {/* Showing Records */}
        {/* <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
          <p className="text-sm text-slate-500 font-medium">
            Showing{" "}
            {rows.length === 0 ? 0 : page * ROWS_PER_PAGE + 1}
            –
            {Math.min((page + 1) * ROWS_PER_PAGE, rows.length)} of{" "}
            {rows.length} HVAC units
          </p>
        </div> */}
      </div>
    );
  };

  // Dynamic Tabs Configuration
  const tabsConfig = [
    {
      title: "Active",
      count: activeCount,
      component: renderTabContent(activeUnits),
    },
    {
      title: "Archived",
      count: archivedCount,
      component: renderTabContent(archivedUnits),
    },
  ];

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            HVAC Units
          </h1>

          <p className="mt-1 text-sm text-slate-500 font-medium">
            Equipment specs, maintenance plans and unit records.
          </p>
        </div>

        {/* Add HVAC Unit Modal */}
        <ModalButton
          open={createOpen}
          setOpen={setCreateOpen}
          title={editingUnit ? "Edit HVAC Unit" : "Add HVAC Unit"}
          trigger={
            <ActionButton
              icon={<HiPlus className="size-4" />}
              label="Add HVAC unit"
              className="shadow-md"
              onClick={() => setEditingUnit(null)}
            />
          }
        >
          <HvacUnitsForm
            initialUnit={editingUnit}
            isOpen={createOpen}
            onSubmit={handleFormSubmit}
            onCancel={() => setCreateOpen(false)}
          />
        </ModalButton>
      </div>

      {/* Active / Archived Tabs */}
      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}