"use client";

import React, { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { HiPlus, HiChevronLeft } from "react-icons/hi2";
import { LuImage } from "react-icons/lu";
import DynamicTabs from "@/components/DynamicTabs/DynamicTabs";
import DynamicTable from "@/components/DynamicTable/DynamicTable";
import FilterBar from "@/components/filterBar/filterBar";
import Card from "@/components/card/Card";
import SelectFields from "@/components/SelectFields";
import ModalButton from "@/components/modalButton/modalButton";
import ActionButton from "@/components/actionButton";
import Badge from "@/components/Badge";
import { useJobs } from "@/context/JobsContext";
import buildingsData from "@/data/buildings.json";
import cn from "@/components/cn";
import { AddBuildingInputs, BuildingItem } from "@/types/BuildingsScreens";
import BuildingForm from "@/components/form-components/BuildingForm";

interface FilterFormInputs {
  client: string;
  warranty: string;
}

const WarrantyBadge = ({ value }: { value: string }) => {
  let colorClass = "bg-slate-100 text-slate-500 border border-slate-200/60";
  if (value?.toLowerCase().includes("active")) {
    colorClass = "bg-emerald-50 text-emerald-600 border border-emerald-100";
  } else if (value?.toLowerCase().includes("expiring")) {
    colorClass = "bg-amber-50 text-amber-600 border border-amber-100";
  }
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        colorClass
      )}
    >
      {value}
    </span>
  );
};

export default function BuildingsPage() {
  const { showNotification } = useJobs();

  // Master list of buildings
  const [buildings, setBuildings] = useState<BuildingItem[]>(
    buildingsData.buildings as BuildingItem[]
  );

  // Detail view state: null for list view, or selected building id
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(
    null
  );

  // Search, pagination and modal state
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [addBuildingOpen, setAddBuildingOpen] = useState(false);

  // Forms
  const filters = useForm<FilterFormInputs>({
    defaultValues: { client: "", warranty: "" },
  });
  const filterValues = useWatch({ control: filters.control });

  const addBuildingForm = useForm<AddBuildingInputs>({
    defaultValues: {
      name: "",
      address: "",
      client: "",
    },
  });

  // Selected building object for detail view
  const selectedBuilding = useMemo(() => {
    if (!selectedBuildingId) return null;
    return buildings.find((b) => b.id === selectedBuildingId) || null;
  }, [buildings, selectedBuildingId]);

  // Editable fields in detail view
  const [detailName, setDetailName] = useState("");
  const [detailAddress, setDetailAddress] = useState("");
  const [detailClient, setDetailClient] = useState("");

  const handleOpenDetail = (building: BuildingItem) => {
    setSelectedBuildingId(building.id);
    setDetailName(building.name);
    setDetailAddress(building.address);
    setDetailClient(building.client);
  };

  // Dropdown options
  const clientOptions = useMemo(() => {
    return buildingsData.clients.map((c) => ({ label: c, value: c }));
  }, []);

  const warrantyOptions = useMemo(() => {
    return [
      { label: "Active", value: "Active" },
      { label: "Expiring", value: "Expiring" },
      { label: "None", value: "None" },
    ];
  }, []);

  // Filtered buildings
  const baseFiltered = useMemo(() => {
    return buildings.filter((b) => {
      const matchesClient =
        !filterValues.client || b.client === filterValues.client;
      const matchesWarranty =
        !filterValues.warranty ||
        b.warranty.toLowerCase().includes(filterValues.warranty.toLowerCase());
      const matchesQuery =
        !query ||
        `${b.name} ${b.address} ${b.client}`
          .toLowerCase()
          .includes(query.toLowerCase());

      return matchesClient && matchesWarranty && matchesQuery;
    });
  }, [buildings, filterValues.client, filterValues.warranty, query]);

  // Handle Add Building submit
  const handleAddBuildingSubmit = (form: AddBuildingInputs) => {
    const newId = form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const newBuilding: BuildingItem = {
      id: newId || `building-${Date.now()}`,
      name: form.name,
      address: form.address,
      client: form.client || "Harbor Group",
      sections: 1,
      sqFt: "5,000",
      openJobs: 0,
      warranty: "Active · 2030",
      warrantyStatus: "active",
      status: "Active",
      roofSections: [
        {
          section: "Section A",
          sqFt: "5,000",
          warranty: "Active · 2030",
          warrantyStatus: "active",
          openJobs: 0,
        },
      ],
      recentJobs: [],
    };

    setBuildings((prev) => [newBuilding, ...prev]);
    setAddBuildingOpen(false);
    addBuildingForm.reset();
    showNotification({
      status: "success",
      title: "Building added",
      message: `${newBuilding.name} was created and linked to ${newBuilding.client}.`,
    });
  };

  // Handle Save in Detail View
  const handleSaveDetail = () => {
    if (!selectedBuilding) return;
    setBuildings((prev) =>
      prev.map((b) =>
        b.id === selectedBuilding.id
          ? {
              ...b,
              name: detailName || b.name,
              address: detailAddress || b.address,
              client: detailClient || b.client,
            }
          : b
      )
    );
    showNotification({
      status: "success",
      title: "Building updated",
      message: `${detailName || selectedBuilding.name} details have been saved.`,
    });
  };

  // Handle Archive / Restore toggle in Detail View
  const handleToggleArchive = () => {
    if (!selectedBuilding) return;
    const nextStatus =
      selectedBuilding.status === "Active" ? "Archived" : "Active";
    setBuildings((prev) =>
      prev.map((b) =>
        b.id === selectedBuilding.id ? { ...b, status: nextStatus } : b
      )
    );
    showNotification({
      status: "info",
      title:
        nextStatus === "Archived"
          ? "Building archived"
          : "Building restored",
      message: `${selectedBuilding.name} is now ${nextStatus.toLowerCase()}.`,
    });
    setSelectedBuildingId(null);
  };

  // ----------------------------------------------------
  // SCREEN 2: BUILDING DETAIL VIEW
  // ----------------------------------------------------
  if (selectedBuilding) {
    return (
      <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Top Header Row with Back link */}
        <div>
          <button
            type="button"
            onClick={() => setSelectedBuildingId(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0ea5e9] hover:text-[#0284c7] transition-colors cursor-pointer group mb-2"
          >
            <HiChevronLeft className="size-4 stroke-[2.5] group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Buildings</span>
          </button>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {selectedBuilding.name}
              </h1>
              <p className="mt-1 text-sm text-slate-500 font-medium">
                {selectedBuilding.address} · Client: {selectedBuilding.client}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <ActionButton
                label={
                  selectedBuilding.status === "Active"
                    ? "Archive building"
                    : "Unarchive building"
                }
                variant="danger"
                className="rounded-full shadow-sm"
                onClick={handleToggleArchive}
              />
              <ActionButton
                label="Save"
                variant="primary"
                className="rounded-full shadow-sm px-6"
                onClick={handleSaveDetail}
              />
            </div>
          </div>
        </div>

        {/* Two-column Detail Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Building info + Roof sections */}
          <div className="lg:col-span-7 space-y-6">
            {/* Card 1: Building info */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-4">
                Building info
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                    Name
                  </label>
                  <input
                    type="text"
                    value={detailName}
                    onChange={(e) => setDetailName(e.target.value)}
                    className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Address
                    </label>
                    <input
                      type="text"
                      value={detailAddress}
                      onChange={(e) => setDetailAddress(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Client
                    </label>
                    <select
                      value={detailClient}
                      onChange={(e) => setDetailClient(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all cursor-pointer"
                    >
                      {buildingsData.clients.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </Card>

            {/* Card 2: Roof sections */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Roof sections
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    showNotification({
                      status: "info",
                      title: "Add Section",
                      message: "Add section clicked.",
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-50 text-[#0ea5e9] hover:bg-sky-100 px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <HiPlus className="size-3.5 stroke-[2.5]" />
                  <span>Add section</span>
                </button>
              </div>

              {/* Sections Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        SECTION
                      </th>
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        SQ FT
                      </th>
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        WARRANTY
                      </th>
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        OPEN JOBS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedBuilding.roofSections.length > 0 ? (
                      selectedBuilding.roofSections.map((sec, idx) => (
                        <tr
                          key={idx}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-3.5 px-4 text-sm font-bold text-slate-900 whitespace-nowrap">
                            {sec.section}
                          </td>
                          <td className="py-3.5 px-4 text-sm font-medium text-slate-700 whitespace-nowrap">
                            {sec.sqFt}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <WarrantyBadge value={sec.warranty} />
                          </td>
                          <td className="py-3.5 px-4 text-sm font-medium text-slate-700 whitespace-nowrap">
                            {sec.openJobs}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-6 text-center text-sm text-slate-400"
                        >
                          No roof sections recorded.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* Right Column: Roof image + Recent jobs */}
          <div className="lg:col-span-5 space-y-6">
            {/* Card 1: Roof image */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-4">
                Roof image
              </h2>
              <div className="aspect-16/10 rounded-2xl bg-[#dff1fd] border border-sky-100 flex items-center justify-center">
                <LuImage className="size-10 text-[#38bdf8]" />
              </div>

              <button
                type="button"
                onClick={() => {
                  showNotification({
                    status: "info",
                    title: "Image Upload",
                    message: "Replace image clicked.",
                  });
                }}
                className="w-full mt-4 flex items-center justify-center gap-2 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm py-2.5 px-5 shadow-2xs transition-colors cursor-pointer"
              >
                <LuImage className="size-4 text-slate-600" />
                <span>Replace image</span>
              </button>
            </Card>

            {/* Card 2: Recent jobs */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-4">
                Recent jobs
              </h2>

              <div className="divide-y divide-slate-100">
                {selectedBuilding.recentJobs.length > 0 ? (
                  selectedBuilding.recentJobs.map((job, idx) => (
                    <div
                      key={idx}
                      className="py-3 flex items-center justify-between gap-2"
                    >
                      <span className="font-bold text-sm text-slate-900">
                        {job.reference}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge variant="type">{job.type}</Badge>
                        <Badge variant="status">{job.status}</Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-sm text-slate-400 text-center">
                    No recent jobs for this building.
                  </p>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // SCREEN 1: BUILDINGS LIST VIEW
  // ----------------------------------------------------
  const ActionButtons = ({ id }: { id: any }) => {
    return (
      <ActionButton
        label="Open"
        variant="link"
        className="text-sm font-semibold"
        onClick={() => handleOpenDetail(id)}
      />
    );
  };

  // Filter bar + DynamicTable for one tab (following jobs/page.tsx pattern)
  const renderTabContent = (rows: BuildingItem[]) => {
    // Prepare table display data compatible with DynamicTable's verifyParam
    const tableData = rows.map((b) => ({
      ...b,
      buildingDisplay: (
        <div>
          <div className="font-bold text-slate-900 leading-snug">{b.name}</div>
          <div className="text-xs text-slate-400 font-normal mt-0.5">
            {b.address}
          </div>
        </div>
      ),
      warrantyDisplay: <WarrantyBadge value={b.warranty} />,
    }));

    return (
      <div className="space-y-6">
        <Card padding="p-0" className="border-0 shadow-none bg-transparent">
          <FilterBar
            placeholder="Search buildings or addresses"
            value={query}
            handleChange={(v) => {
              setQuery(v);
              setPage(0);
            }}
          >
            <SelectFields
              label="Client"
              fieldName="client"
              control={filters.control}
              variant="filter"
              placeholder="Client"
              options={clientOptions}
            />

            <SelectFields
              label="Warranty"
              fieldName="warranty"
              control={filters.control}
              variant="filter"
              placeholder="Warranty"
              options={warrantyOptions}
            />
          </FilterBar>
        </Card>

        <div className="mt-5 w-full min-w-0 overflow-hidden">
          <DynamicTable
            tableHeader={[ "BUILDING", "CLIENT", "SECTIONS", "SQ FT", "OPEN JOBS", "WARRANTY" ]}
            verifyParam={[ "buildingDisplay", "client", "sections", "sqFt", "openJobs", "warrantyDisplay" ]}
            data={tableData.slice(page * 5, page * 5 + 5)}
            Action={ActionButtons}
            actionText=""
            count={rows.length}
            page={page}
            rowsPerPage={5}
            onPageChange={setPage}
            fetchList={() => rows}
            itemLabel="buildings"
          />
        </div>
      </div>
    );
  };

  // Active / Archived counts
  const activeRows = baseFiltered.filter((b) => b.status === "Active");
  const archivedRows = baseFiltered.filter((b) => b.status === "Archived");

  const tabsConfig = [
    {
      title: "Active",
      count: buildings.filter((b) => b.status === "Active").length,
      component: renderTabContent(activeRows),
    },
    {
      title: "Archived",
      count: buildings.filter((b) => b.status === "Archived").length,
      component: renderTabContent(archivedRows),
    },
  ];

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Buildings
          </h1>
          <p className="mt-1 text-sm text-slate-500 font-medium">
            Archived buildings are hidden from active lists.
          </p>
        </div>

        {/* SCREEN 3: Add building Modal using ModalButton */}
        <div className="flex items-center gap-3">
          <ModalButton
            open={addBuildingOpen}
            setOpen={setAddBuildingOpen}
            title="Add building"
            trigger={
              <ActionButton
                icon={<HiPlus className="size-4 stroke-[2.5]" />}
                label="Add building"
                className="shadow-md"
              />
            }
          >
            <BuildingForm setBuildings={setBuildings} setAddBuildingOpen={setAddBuildingOpen} showNotification={showNotification} clientOptions={clientOptions} />
          </ModalButton>
        </div>
      </div>

      {/* DynamicTabs component used exactly like in jobs/page.tsx */}
      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}
