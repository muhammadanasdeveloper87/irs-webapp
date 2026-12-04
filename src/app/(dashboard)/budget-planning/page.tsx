"use client";

import React, { useMemo, useState } from "react";
import { HiPlus, HiOutlineBanknotes, HiArrowsRightLeft } from "react-icons/hi2";
import Card from "@/components/card/Card";
import ModalButton from "@/components/modalButton/modalButton";
import ActionButton from "@/components/actionButton";
import BudgetPlanForm from "@/components/form-components/BudgetPlanForm";
import budgetPlansData from "@/data/budgetPlans.json";
import roofSectionsData from "@/data/roofSections.json";
import { RoofSectionItem } from "@/types/RoofSections";
import {
  BudgetPlanItem,
  BudgetPlanFormInputs,
  BudgetSectionItem,
  PlanRates,
  RoofSystem,
  SectionCondition,
  WorkAction,
} from "@/types/BudgetPlanning";
import { LuRepeat } from "react-icons/lu";

// ---------- Helpers ----------

const currency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);

const ACTION_OPTIONS: WorkAction[] = ["Restore", "Defer", "Replace"];

const selectClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none focus:border-sky-400";

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400";

const conditionStyles: Record<SectionCondition, string> = {
  Good: "bg-green-100 text-green-700",
  Fair: "bg-amber-100 text-amber-700",
  Poor: "bg-red-100 text-red-600",
};

const statusStyles: Record<string, string> = {
  Draft: "bg-amber-100 text-amber-700",
  Active: "bg-green-100 text-green-700",
  Archived: "bg-slate-100 text-slate-500",
};

// Cost of one section based on the plan's rates
const sectionCost = (section: BudgetSectionItem, rates: PlanRates) => {
  if (section.action === "Defer") return 0;
  const rate =
    section.action === "Restore" ? rates.restorePerSqFt : rates.replacePerSqFt;
  return section.area * rate;
};

// Simplified condition estimate for a given year:
// - restored / replaced sections become Good in their work year
// - ageing EPDM becomes Fair at 20 years and Poor at 25
const conditionInYear = (
  section: BudgetSectionItem,
  year: number
): SectionCondition => {
  if (section.action !== "Defer" && section.year <= year) return "Good";

  if (section.system === "EPDM") {
    const age = year - section.installYear;
    if (age >= 25) return "Poor";
    if (age >= 20 && section.condition === "Good") return "Fair";
  }

  return section.condition;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const csvCell = (value: string | number) =>
  `"${String(value).replace(/"/g, '""')}"`;

// ---------- Small presentational pieces ----------

function ConditionBadge({ condition }: { condition: SectionCondition }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${conditionStyles[condition]}`}
    >
      {condition}
    </span>
  );
}

function StatCard({
  label,
  value,
  tone = "sky",
}: {
  label: string;
  value: string;
  tone?: "sky" | "green";
}) {
  return (
    <Card padding="p-5" className="min-w-0">
      <div className="flex items-center gap-3">
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
            tone === "green"
              ? "bg-green-100 text-green-600"
              : "bg-sky-100 text-sky-600"
          }`}
        >
          <HiOutlineBanknotes className="size-5" />
        </span>
        <p className="text-sm font-semibold text-slate-500">{label}</p>
      </div>
      <p className="mt-4 truncate text-2xl font-extrabold tracking-tight text-slate-900 xl:text-3xl">
        {value}
      </p>
    </Card>
  );
}

// ---------- Page ----------

export default function BudgetPlanningPage() {
  // Main Data
  const [plans, setPlans] = useState<BudgetPlanItem[]>(
    budgetPlansData as BudgetPlanItem[]
  );
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    (budgetPlansData as BudgetPlanItem[])[0]?.id ?? ""
  );

  // Modal States
  const [formOpen, setFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<BudgetPlanItem | null>(null);

  // Selected plan (archived plans are hidden from the dropdown)
  const visiblePlans = plans.filter((item) => item.status !== "Archived");
  const plan =
    visiblePlans.find((item) => item.id === selectedPlanId) ??
    visiblePlans[0] ??
    null;

  // Update one plan by id
  const updatePlan = (id: string, updater: (p: BudgetPlanItem) => BudgetPlanItem) => {
    setPlans((prev) => prev.map((item) => (item.id === id ? updater(item) : item)));
  };

  // ---------- Derived numbers ----------

  const summary = useMemo(() => {
    if (!plan) return null;

    const years = Array.from({ length: plan.years }, (_, i) => plan.firstYear + i);

    const yearRows = years.map((year) => {
      const capital = plan.sections
        .filter((section) => section.year === year)
        .reduce((sum, section) => sum + sectionCost(section, plan.rates), 0);

      const total = plan.annualPmAmount + capital;

      return {
        year,
        total,
        buffer: plan.annualCap - total,
        percent: plan.annualCap > 0 ? Math.min(100, (total / plan.annualCap) * 100) : 0,
        counts: {
          Good: plan.sections.filter((s) => conditionInYear(s, year) === "Good").length,
          Fair: plan.sections.filter((s) => conditionInYear(s, year) === "Fair").length,
          Poor: plan.sections.filter((s) => conditionInYear(s, year) === "Poor").length,
        },
      };
    });

    const plannedCapital = plan.sections.reduce(
      (sum, section) => sum + sectionCost(section, plan.rates),
      0
    );

    // Sections with work planned but no cost (e.g. missing rate)
    const uncosted = plan.sections.filter(
      (section) => section.action !== "Defer" && sectionCost(section, plan.rates) === 0
    ).length;

    return {
      years,
      yearRows,
      plannedCapital,
      uncosted,
      total: yearRows.reduce((sum, row) => sum + row.total, 0),
    };
  }, [plan]);

  // ---------- Handlers ----------

  const handleOpenCreate = () => {
    setEditingPlan(null);
    setFormOpen(true);
  };

  const handleOpenEdit = () => {
    if (!plan) return;
    setEditingPlan(plan);
    setFormOpen(true);
  };

  const handleFormSubmit = (form: BudgetPlanFormInputs) => {
    const firstYear = Number(form.firstYear);
    const years = Number(form.years);
    const lastYear = firstYear + years - 1;

    const values = {
      name: form.name,
      client: form.client,
      status: form.status,
      firstYear,
      years,
      annualCap: Number(form.annualCap),
      annualPmAmount: Number(form.annualPmAmount),
      currentYearCapital: Number(form.currentYearCapital),
    };

    if (editingPlan) {
      // Update settings, keep sections but keep their years inside the new range
      updatePlan(editingPlan.id, (item) => ({
        ...item,
        ...values,
        sections: item.sections.map((section) => ({
          ...section,
          year: clamp(section.year, firstYear, lastYear),
        })),
      }));
    } else {
      const newPlan: BudgetPlanItem = {
        id: `BP-${Date.now()}`,
        ...values,
        rates: { restorePerSqFt: 12, replacePerSqFt: 25 },
        sections: [],
      };

      setPlans((prev) => [newPlan, ...prev]);
      setSelectedPlanId(newPlan.id);
    }

    setFormOpen(false);
    setEditingPlan(null);
  };

  const handleDuplicate = () => {
    if (!plan) return;

    const stamp = Date.now();
    const copy: BudgetPlanItem = {
      ...plan,
      id: `BP-${stamp}`,
      name: `${plan.name} (Copy)`,
      status: "Draft",
      sections: plan.sections.map((section, index) => ({
        ...section,
        id: `BS-${stamp}-${index}`,
      })),
    };

    setPlans((prev) => [copy, ...prev]);
    setSelectedPlanId(copy.id);
  };

  const handleArchive = () => {
    if (!plan) return;

    updatePlan(plan.id, (item) => ({ ...item, status: "Archived" }));

    const next = visiblePlans.find((item) => item.id !== plan.id);
    setSelectedPlanId(next?.id ?? "");
  };

  // Edit one row in the work plan table
  const handleSectionChange = (
    sectionId: string,
    patch: Partial<BudgetSectionItem>
  ) => {
    if (!plan) return;

    updatePlan(plan.id, (item) => ({
      ...item,
      sections: item.sections.map((section) =>
        section.id === sectionId ? { ...section, ...patch } : section
      ),
    }));
  };

  // Load roof sections (from the Roof Sections page data) into this plan
  const handleLoadSections = () => {
    if (!plan) return;

    const existing = new Set(
      plan.sections.map((section) => `${section.building}|${section.sectionName}`)
    );
    const stamp = Date.now();

    const incoming: BudgetSectionItem[] = (roofSectionsData as RoofSectionItem[])
      .filter(
        (section) =>
          !section.isArchived &&
          !existing.has(`${section.building}|${section.sectionName}`)
      )
      .map((section, index) => ({
        id: `BS-${stamp}-${index}`,
        building: section.building,
        sectionName: section.sectionName,
        installYear: Number(section.installYear),
        system: section.roofSystem as RoofSystem,
        area: Number(String(section.area).replace(/\D/g, "")),
        condition: section.condition as SectionCondition,
        action: "Defer" as WorkAction,
        year: plan.firstYear,
        notes: "",
      }));

    if (incoming.length === 0) return;

    updatePlan(plan.id, (item) => ({
      ...item,
      sections: [...item.sections, ...incoming],
    }));
  };

  const handleExportCsv = () => {
    if (!plan) return;

    const header = ["Building", "Section", "Install Year", "System", "Area (sq ft)", "Condition", "Action", "Year", "Cost", "Notes"];

    const rows = plan.sections.map((section) => [
      section.building,
      section.sectionName,
      section.installYear,
      section.system,
      section.area,
      section.condition,
      section.action,
      section.year,
      sectionCost(section, plan.rates),
      section.notes,
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${plan.name.replace(/\s+/g, "-").toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // TODO: no designs yet for these two, wire them up when ready
  const handleEditRates = () => {};
  const handlePlanHistory = () => {};

  // ---------- Render ----------

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Budget Planning
          </h1>

          <p className="mt-1 text-sm text-slate-500 font-medium">
            Interactive roof-work planning by client, section and year — Module 16.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ActionButton
            label="Duplicate Plan"
            variant="secondary"
            className="rounded-full"
            onClick={handleDuplicate}
          />

          {/* New / Edit Budget Plan Modal */}
          <ModalButton
            open={formOpen}
            setOpen={setFormOpen}
            title={editingPlan ? "Edit Budget Plan" : "Create Budget Plan"}
            trigger={
              <ActionButton
                icon={<HiPlus className="size-4" />}
                label="New Plan"
                className="shadow-md"
                onClick={handleOpenCreate}
              />
            }
          >
            <BudgetPlanForm
              initialPlan={editingPlan}
              isOpen={formOpen}
              onSubmit={handleFormSubmit}
              onCancel={() => setFormOpen(false)}
            />
          </ModalButton>
        </div>
      </div>

      {!plan || !summary ? (
        <Card padding="p-8" className="text-center">
          <p className="text-lg font-bold text-slate-900">No budget plans yet</p>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Create a new plan to start planning roof work by year.
          </p>
        </Card>
      ) : (
        <>
          {/* Plan Toolbar */}
          <Card padding="p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 lg:w-full lg:max-w-sm">
                <span className="text-xs font-medium text-slate-400">Plan</span>
                <select
                  value={plan.id}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="h-11 min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-900 outline-none"
                >
                  {visiblePlans.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <ActionButton label="Edit Settings" variant="secondary" className="rounded-full text-xs" onClick={handleOpenEdit} />
                <ActionButton label="Edit Rates" variant="secondary" className="rounded-full text-xs" onClick={handleEditRates} />
                <ActionButton label="Plan History" variant="secondary" className="rounded-full text-xs" onClick={handlePlanHistory} />
                <ActionButton label="Export CSV" variant="secondary" className="rounded-full text-xs" onClick={handleExportCsv} />
                <ActionButton label="Archive Plan" variant="secondary" className="rounded-full text-xs bg-red-50 text-red-600 border-red-100" onClick={handleArchive} />
              </div>
            </div>
          </Card>

          {/* Stat Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Planned Capital Work" value={currency(summary.plannedCapital)} />
            <StatCard label="Annual Cap" value={currency(plan.annualCap)} />
            <StatCard label="PM Program / Year" value={currency(plan.annualPmAmount)} />
            <StatCard label="Uncosted Sections" value={String(summary.uncosted)} tone="green" />
          </div>

          {/* Annual Budget Summary + Plan Summary */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            {/* Annual Budget Summary */}
            <Card padding="p-5 sm:p-6" className="lg:col-span-3 min-w-0">
              <h2 className="text-xl font-extrabold text-slate-900">
                Annual Budget Summary
              </h2>

              <div className="mt-5 space-y-6">
                {summary.yearRows.map((row) => (
                  <div key={row.year}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="text-base font-bold text-slate-900">
                        {row.year}
                      </span>
                      <span className="text-sm">
                        <span className="font-bold text-slate-900">
                          {currency(row.total)}
                        </span>{" "}
                        <span className="text-slate-400">
                          / {currency(plan.annualCap)}
                        </span>
                      </span>
                    </div>

                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          row.buffer < 0 ? "bg-red-500" : "bg-sky-500"
                        }`}
                        style={{ width: `${row.percent}%` }}
                      />
                    </div>

                    <p
                      className={`mt-2 text-xs font-medium ${
                        row.buffer < 0 ? "text-red-500" : "text-slate-400"
                      }`}
                    >
                      {row.buffer < 0
                        ? `Over cap by ${currency(Math.abs(row.buffer))}`
                        : `Available buffer ${currency(row.buffer)}`}
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            {/* Plan Summary */}
            <Card padding="p-5 sm:p-6" className="lg:col-span-2 min-w-0">
              <h2 className="text-xl font-extrabold text-slate-900">Plan Summary</h2>

              <div className="mt-5 divide-y divide-slate-100">
                <div className="grid grid-cols-2 gap-4 pb-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-400">Client</p>
                    <p className="mt-1 font-bold text-slate-900">{plan.client}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400">Status</p>
                    <span
                      className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[plan.status]}`}
                    >
                      {plan.status}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 py-4">
                  <div>
                    <p className="text-xs font-medium text-slate-400">First Year</p>
                    <p className="mt-1 font-bold text-slate-900">{plan.firstYear}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400">Plan Years</p>
                    <p className="mt-1 font-bold text-slate-900">{plan.years}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 py-4">
                  <div>
                    <p className="text-xs font-medium text-slate-400">Planned Sections</p>
                    <p className="mt-1 font-bold text-slate-900">{plan.sections.length}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      {plan.years}-Year Total
                    </p>
                    <p className="mt-1 font-bold text-slate-900">
                      {currency(summary.total)}
                    </p>
                  </div>
                </div>
              </div>

              <h3 className="mt-2 text-base font-bold text-slate-900">
                Estimated Condition Outlook
              </h3>
              <p className="mt-2 text-xs font-medium leading-relaxed text-slate-500">
                A simplified estimate: sections scheduled for restore/replace
                become Good in their work year. Ageing EPDM sections become Fair
                at 20 years and Poor at 25.
              </p>

              <div className="mt-4 space-y-2">
                {summary.yearRows.map((row) => (
                  <div
                    key={row.year}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-4 py-3"
                  >
                    <span className="text-sm font-bold text-slate-900">{row.year}</span>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
                        Good {row.counts.Good}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                        Fair {row.counts.Fair}
                      </span>
                      <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-600">
                        Poor {row.counts.Poor}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Roof Section Work Plan */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold text-slate-900">
                Roof Section Work Plan
              </h2>

              <ActionButton
                icon={<LuRepeat className="size-5" />}
                label="Load"
                className="shadow-md flex-row-reverse"
                onClick={handleLoadSections}
              />
            </div>

            {plan.sections.length === 0 ? (
              <Card padding="p-8" className="text-center">
                <p className="text-sm font-medium text-slate-500">
                  No sections in this plan yet. Click Load to add your roof sections.
                </p>
              </Card>
            ) : (
              <>
                {/* Desktop / tablet table */}
                <Card padding="p-0" className="hidden md:block overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[960px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                        <tr>
                          <th className="px-6 py-4">Building / Section</th>
                          <th className="px-3 py-4">System</th>
                          <th className="px-3 py-4">Area</th>
                          <th className="px-3 py-4">Condition</th>
                          <th className="px-3 py-4">Action</th>
                          <th className="px-3 py-4">Year</th>
                          <th className="px-3 py-4">Cost</th>
                          <th className="px-3 py-4 pr-6">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {plan.sections.map((section) => (
                          <tr key={section.id}>
                            <td className="px-6 py-4">
                              <p className="font-bold text-slate-900">{section.building}</p>
                              <p className="text-xs text-slate-500">
                                {section.sectionName} · {section.installYear}
                              </p>
                            </td>
                            <td className="px-3 py-4 font-medium text-slate-800">{section.system}</td>
                            <td className="px-3 py-4 font-medium text-slate-800">
                              {section.area.toLocaleString("en-US")}
                            </td>
                            <td className="px-3 py-4">
                              <ConditionBadge condition={section.condition} />
                            </td>
                            <td className="px-3 py-4">
                              <select
                                value={section.action}
                                onChange={(e) =>
                                  handleSectionChange(section.id, {
                                    action: e.target.value as WorkAction,
                                  })
                                }
                                className={`${selectClass} min-w-[7.5rem]`}
                              >
                                {ACTION_OPTIONS.map((option) => (
                                  <option key={option} value={option}>{option}</option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-4">
                              <select
                                value={section.year}
                                onChange={(e) =>
                                  handleSectionChange(section.id, {
                                    year: Number(e.target.value),
                                  })
                                }
                                className={`${selectClass} min-w-[6.5rem]`}
                              >
                                {summary.years.map((year) => (
                                  <option key={year} value={year}>{year}</option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-4 font-bold text-slate-900">
                              {currency(sectionCost(section, plan.rates))}
                            </td>
                            <td className="px-3 py-4 pr-6">
                              <input
                                value={section.notes}
                                onChange={(e) =>
                                  handleSectionChange(section.id, { notes: e.target.value })
                                }
                                placeholder="Work note"
                                className={`${inputClass} min-w-[8rem]`}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {/* Mobile cards */}
                <div className="space-y-4 md:hidden">
                  {plan.sections.map((section) => (
                    <Card key={section.id} padding="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900">{section.building}</p>
                          <p className="text-xs text-slate-500">
                            {section.sectionName} · {section.installYear}
                          </p>
                        </div>
                        <ConditionBadge condition={section.condition} />
                      </div>

                      <div className="mt-3 flex items-center justify-between text-sm font-medium text-slate-600">
                        <span>
                          {section.system} · {section.area.toLocaleString("en-US")} sq ft
                        </span>
                        <span className="font-bold text-slate-900">
                          {currency(sectionCost(section, plan.rates))}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-3">
                        <select
                          value={section.action}
                          onChange={(e) =>
                            handleSectionChange(section.id, {
                              action: e.target.value as WorkAction,
                            })
                          }
                          className={selectClass}
                        >
                          {ACTION_OPTIONS.map((option) => (
                            <option key={option} value={option}>{option}</option>
                          ))}
                        </select>

                        <select
                          value={section.year}
                          onChange={(e) =>
                            handleSectionChange(section.id, {
                              year: Number(e.target.value),
                            })
                          }
                          className={selectClass}
                        >
                          {summary.years.map((year) => (
                            <option key={year} value={year}>{year}</option>
                          ))}
                        </select>
                      </div>

                      <input
                        value={section.notes}
                        onChange={(e) =>
                          handleSectionChange(section.id, { notes: e.target.value })
                        }
                        placeholder="Work note"
                        className={`${inputClass} mt-3`}
                      />
                    </Card>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}