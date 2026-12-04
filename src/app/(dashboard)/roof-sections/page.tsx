
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { HiPlus } from "react-icons/hi2";
import DynamicTabs from "@/components/DynamicTabs/DynamicTabs";
import FilterBar from "@/components/filterBar/filterBar";
import Card from "@/components/card/Card";
import SelectFields from "@/components/SelectFields";
import ModalButton from "@/components/modalButton/modalButton";
import ActionButton from "@/components/actionButton";
import DynamicTable from "@/components/DynamicTable/DynamicTable";
import RoofSectionsForm from "@/components/form-components/RoofSectionsForm";
import roofSectionsData from "@/data/roofSections.json";
import { RoofSectionItem, RoofSectionFormInputs, RoofSectionFilterInputs } from "@/types/RoofSections";

const ROWS_PER_PAGE = 7;

export default function RoofSectionsPage() {

  // Main Data
  const [roofSections, setRoofSections] = useState<RoofSectionItem[]>(
    roofSectionsData as RoofSectionItem[]
  );

  // Page States
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  // Modal States
  const [createOpen, setCreateOpen] = useState(false);
  const [editingSection, setEditingSection] =
    useState<RoofSectionItem | null>(null);

  // Filter Form
  const filters = useForm<RoofSectionFilterInputs>({
    defaultValues: {
      building: "",
      condition: "",
    },
  });

  const filterValues = useWatch({
    control: filters.control,
  });

  // Unique Building Options
  const buildingOptions = useMemo(() => {
    const buildings = new Set(
      roofSections.map((section) => section.building)
    );

    return Array.from(buildings).map((building) => ({
      label: building,
      value: building,
    }));
  }, [roofSections]);

  // Condition Options
  const conditionOptions = [
    { label: "Good", value: "Good" },
    { label: "Fair", value: "Fair" },
    { label: "Poor", value: "Poor" },
  ];

  // Search + Filter
  const filteredSections = useMemo(() => {

    return roofSections.filter((section) => {

      const matchesBuilding =
        !filterValues.building ||
        section.building === filterValues.building;

      const matchesCondition =
        !filterValues.condition ||
        section.condition === filterValues.condition;

      const matchesQuery =
        !query ||
        `${section.sectionName} ${section.building} ${section.roofSystem}`
          .toLowerCase()
          .includes(query.toLowerCase());

      return (
        matchesBuilding &&
        matchesCondition &&
        matchesQuery
      );
    });

  }, [
    roofSections,
    filterValues.building,
    filterValues.condition,
    query,
  ]);

  // Active / Archived Records
  const activeSections = filteredSections.filter(
    (section) => !section.isArchived
  );

  const archivedSections = filteredSections.filter(
    (section) => section.isArchived
  );

  // Actual Counts (not affected by filters)
  const activeCount = roofSections.filter(
    (section) => !section.isArchived
  ).length;

  const archivedCount = roofSections.filter(
    (section) => section.isArchived
  ).length;

  // Reset Pagination When Filters Change
  useEffect(() => {
    setPage(0);
  }, [filterValues.building, filterValues.condition]);

  // Open Edit Modal
  const handleEdit = (section: RoofSectionItem) => {
    setEditingSection(section);
    setCreateOpen(true);
  };

  // Archive Section
  const handleArchive = (section: RoofSectionItem) => {

    setRoofSections((prev) =>
      prev.map((item) =>
        item.id === section.id
          ? { ...item, isArchived: true }
          : item
      )
    );

    setPage(0);
  };

  // Restore Section
  const handleRestore = (section: RoofSectionItem) => {

    setRoofSections((prev) =>
      prev.map((item) =>
        item.id === section.id
          ? { ...item, isArchived: false }
          : item
      )
    );

    setPage(0);
  };

  // Save New / Updated Roof Section
  const handleFormSubmit = (form: RoofSectionFormInputs) => {

    const newSection: RoofSectionItem = {
      id: editingSection?.id || `RS-${Date.now()}`,
      sectionName: form.sectionName,
      building: form.building,
      roofSystem: form.roofSystem,
      area: `${Number(form.squareFeet).toLocaleString("en-US")} sq ft`,
      installYear: form.installYear,
      condition: form.condition,
      isArchived: editingSection?.isArchived ?? false,
    };

    if (editingSection) {
      // Update Existing Section
      setRoofSections((prev) =>
        prev.map((section) =>
          section.id === editingSection.id
            ? newSection
            : section
        )
      );

    } else {

      // Create New Section
      setRoofSections((prev) => [
        newSection,
        ...prev,
      ]);
    }

    setCreateOpen(false);
    setEditingSection(null);
    setPage(0);
  };

  // Table Actions
  const ActionButtons = ({ id }: { id: RoofSectionItem }) => {

    return (
      <div className="flex items-center gap-2">

        <ActionButton
          label="Edit"
          variant="secondary"
          className="rounded-full text-sm p-5"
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

  const renderTabContent = (rows: RoofSectionItem[]) => (
    <div className="space-y-6">
      <Card
        padding="p-0"
        className="border-0 shadow-none bg-transparent"
      >
        <FilterBar
          placeholder="Search sections or buildings"
          value={query}
          handleChange={(value) => {
            setQuery(value);
            setPage(0);
          }}
        >
          <SelectFields label="Building" fieldName="building" control={filters.control} variant="filter" placeholder="Building" options={buildingOptions} />
          <SelectFields label="Condition" fieldName="condition" control={filters.control} variant="filter" placeholder="Condition" options={conditionOptions} />
        </FilterBar>
      </Card>

      {/* Roof Sections Table */}
      <div className="mt-5">
        <DynamicTable
          tableHeader={[ "SECTION", "BUILDING", "SYSTEM", "AREA", "INSTALL YEAR", "CONDITION" ]}
          verifyParam={[ "sectionName", "building", "roofSystem", "area", "installYear", "condition" ]}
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
        <p className="text-sm text-slate-500 font-medium">
          Showing{" "}
          {rows.length === 0
            ? 0
            : page * ROWS_PER_PAGE + 1}
          –
          {Math.min(
            (page + 1) * ROWS_PER_PAGE,
            rows.length
          )}{" "}
          of {rows.length} roof sections
        </p>
      </div>
    </div>
  );

  // Dynamic Tabs Configuration
  const tabsConfig = [
    {
      title: "Active",
      count: activeCount,
      component: renderTabContent(activeSections),
    },
    {
      title: "Archived",
      count: archivedCount,
      component: renderTabContent(archivedSections),
    },
  ];
  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Roof Sections
          </h1>

          <p className="mt-1 text-sm text-slate-500 font-medium">
            Manage section-level roofing records and conditions.
          </p>

        </div>

        {/* Add Roof Section Modal */}
        <ModalButton
          open={createOpen}
          setOpen={setCreateOpen}
          title={
            editingSection
              ? "Edit Roof Section"
              : "Add Roof Section"
          }
          trigger={
            <ActionButton
              icon={<HiPlus className="size-4" />}
              label="Add roof section"
              className="shadow-md"
              onClick={() => setEditingSection(null)}
            />
          }
        >

          <RoofSectionsForm
            initialSection={editingSection}
            isOpen={createOpen}
            onSubmit={handleFormSubmit}
            onCancel={() => setCreateOpen(false)}
          />

        </ModalButton>

      </div>

      {/* Active / Archived Tabs */}
      <DynamicTabs
        steps={tabsConfig}
        onChange={() => setPage(0)}
      />

    </div>
  );
}
