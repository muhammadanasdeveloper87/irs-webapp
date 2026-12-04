"use client";

import React, { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { HiPlus, HiChevronLeft } from "react-icons/hi2";
import DynamicTabs from "@/components/DynamicTabs/DynamicTabs";
import DynamicTable from "@/components/DynamicTable/DynamicTable";
import FilterBar from "@/components/filterBar/filterBar";
import Card from "@/components/card/Card";
import InputFields from "@/components/InputFields";
import SelectFields from "@/components/SelectFields";
import ModalButton from "@/components/modalButton/modalButton";
import ActionButton from "@/components/actionButton";
import ButtonContainer from "@/components/buttonContainer";
import Badge from "@/components/Badge";
import { useJobs } from "@/context/JobsContext";
import teamData from "@/data/team.json";
import cn from "@/components/cn";

export interface AssignedJob {
  job: string;
  due: string;
  status: string;
  priority: string;
}

export interface RecentJob {
  reference: string;
  type: string;
  status: string;
}

export interface TeamMemberItem {
  id: string;
  name: string;
  email: string;
  role: string;
  jobs: number | string;
  capacity: string;
  skills: string;
  status: string;
  activeStatus: "Active" | "Inactive";
  subtitle: string;
  workload: {
    text: string;
    capacityText: string;
    percentage: number;
    note: string;
  };
  assignedJobs: AssignedJob[];
  recentJobs: RecentJob[];
}

interface AddMemberInputs {
  name: string;
  email: string;
  role: string;
}

interface FilterFormInputs {
  role: string;
  status: string;
}

const MemberStatusBadge = ({ value }: { value: string }) => {
  let colorClass = "bg-slate-100 text-slate-600 border border-slate-200/60";
  if (value === "On duty") {
    colorClass = "bg-emerald-50 text-emerald-600 border border-emerald-100";
  } else if (value === "Off today") {
    colorClass = "bg-amber-50 text-amber-600 border border-amber-100";
  } else if (value === "Admin") {
    colorClass = "bg-sky-50 text-sky-600 border border-sky-100";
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

export default function TeamPage() {
  const { showNotification } = useJobs();

  // Master list of team members
  const [members, setMembers] = useState<TeamMemberItem[]>(
    teamData.members as TeamMemberItem[]
  );

  // Detail view state: null for list view, string (id) for detail view
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  // Search, pagination and modal state
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const rowsPerPage = 5;
  const [addMemberOpen, setAddMemberOpen] = useState(false);

  // Forms
  const filters = useForm<FilterFormInputs>({
    defaultValues: { role: "", status: "" },
  });
  const filterValues = useWatch({ control: filters.control });

  const addMemberForm = useForm<AddMemberInputs>({
    defaultValues: {
      name: "",
      email: "",
      role: "Technician",
    },
  });

  // Selected member object for detail view
  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    return members.find((m) => m.id === selectedMemberId) || null;
  }, [members, selectedMemberId]);

  // Editable fields in detail view
  const [detailName, setDetailName] = useState("");
  const [detailEmail, setDetailEmail] = useState("");
  const [detailRole, setDetailRole] = useState("Technician");

  const handleOpenDetail = (member: TeamMemberItem) => {
    setSelectedMemberId(member.id);
    setDetailName(member.name);
    setDetailEmail(member.email);
    setDetailRole(member.role);
  };

  // Dropdown options
  const roleOptions = useMemo(() => {
    return teamData.roles.map((r) => ({ label: r, value: r }));
  }, []);

  const statusOptions = useMemo(() => {
    return teamData.statuses.map((s) => ({ label: s, value: s }));
  }, []);

  // Filtered members list
  const baseFiltered = useMemo(() => {
    return members.filter((m) => {
      const matchesRole = !filterValues.role || m.role === filterValues.role;
      const matchesStatus =
        !filterValues.status || m.status === filterValues.status;
      const matchesQuery =
        !query ||
        `${m.name} ${m.email} ${m.role} ${m.skills}`
          .toLowerCase()
          .includes(query.toLowerCase());

      return matchesRole && matchesStatus && matchesQuery;
    });
  }, [members, filterValues.role, filterValues.status, query]);

  // Handle Add Member submit
  const handleAddMemberSubmit = (form: AddMemberInputs) => {
    const newId = form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const newMember: TeamMemberItem = {
      id: newId || `member-${Date.now()}`,
      name: form.name,
      email: form.email,
      role: form.role || "Technician",
      jobs: 0,
      capacity: "0%",
      skills: form.role === "Admin" ? "All" : "Roofing",
      status: "On duty",
      activeStatus: "Active",
      subtitle: `${form.role || "Technician"} · ${form.email}`,
      workload: {
        text: "0 of 8 jobs",
        capacityText: "0% of weekly capacity",
        percentage: 0,
        note: "0 jobs due today · 0 awaiting approval",
      },
      assignedJobs: [],
      recentJobs: [],
    };

    setMembers((prev) => [newMember, ...prev]);
    setAddMemberOpen(false);
    addMemberForm.reset();
    showNotification({
      status: "success",
      title: "Invite sent",
      message: `An invitation has been sent to ${newMember.email}.`,
    });
  };

  // Handle Save in Detail View
  const handleSaveDetail = () => {
    if (!selectedMember) return;
    setMembers((prev) =>
      prev.map((m) =>
        m.id === selectedMember.id
          ? {
              ...m,
              name: detailName || m.name,
              email: detailEmail || m.email,
              role: detailRole || m.role,
              subtitle: `${detailRole || m.role} · Roofing & HVAC · ${
                detailEmail || m.email
              }`,
            }
          : m
      )
    );
    showNotification({
      status: "success",
      title: "Member updated",
      message: `${detailName || selectedMember.name}'s profile has been saved.`,
    });
  };

  // Handle Deactivate / Activate toggle
  const handleToggleActive = (member: TeamMemberItem) => {
    const nextStatus =
      member.activeStatus === "Active" ? "Inactive" : "Active";
    setMembers((prev) =>
      prev.map((m) =>
        m.id === member.id
          ? {
              ...m,
              activeStatus: nextStatus,
              status: nextStatus === "Inactive" ? "Inactive" : "On duty",
            }
          : m
      )
    );
    showNotification({
      status: "info",
      title:
        nextStatus === "Inactive"
          ? "Member deactivated"
          : "Member reactivated",
      message: `${member.name} is now ${nextStatus.toLowerCase()}.`,
    });
    if (selectedMemberId === member.id) {
      setSelectedMemberId(null);
    }
  };

  // ----------------------------------------------------
  // SCREEN 2: TEAM MEMBER DETAILS VIEW (Alex Morgan)
  // ----------------------------------------------------
  if (selectedMember) {
    const assignedJobsList = selectedMember.assignedJobs || [];
    const recentJobsList = selectedMember.recentJobs || [];
    const firstName = selectedMember.name.split(" ")[0] || selectedMember.name;

    return (
      <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Top Header Row with Back link */}
        <div>
          <button
            type="button"
            onClick={() => setSelectedMemberId(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0ea5e9] hover:text-[#0284c7] transition-colors cursor-pointer group mb-2"
          >
            <HiChevronLeft className="size-4 stroke-[2.5] group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Team</span>
          </button>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {selectedMember.name}
              </h1>
              <p className="mt-1 text-sm text-slate-500 font-medium">
                {selectedMember.subtitle ||
                  `${selectedMember.role} · Roofing & HVAC · ${selectedMember.email}`}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <ActionButton
                label={
                  selectedMember.activeStatus === "Active"
                    ? "Deactivate"
                    : "Activate"
                }
                variant="danger"
                className="rounded-full shadow-sm"
                onClick={() => handleToggleActive(selectedMember)}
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

        {/* Two-column layout matching Screenshot 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Profile + Assigned jobs */}
          <div className="lg:col-span-7 space-y-6">
            {/* Card 1: Profile */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-4">
                Profile
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                    Full name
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
                      Email
                    </label>
                    <input
                      type="email"
                      value={detailEmail}
                      onChange={(e) => setDetailEmail(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Role
                    </label>
                    <select
                      value={detailRole}
                      onChange={(e) => setDetailRole(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all cursor-pointer"
                    >
                      {teamData.roles.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </Card>

            {/* Card 2: Assigned jobs */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Assigned jobs
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    showNotification({
                      status: "info",
                      title: "Assign Job",
                      message: `Assign job modal triggered for ${selectedMember.name}.`,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-50 text-[#0ea5e9] hover:bg-sky-100 px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <HiPlus className="size-3.5 stroke-[2.5]" />
                  <span>Assign job</span>
                </button>
              </div>

              {/* Assigned jobs sub-table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        JOB
                      </th>
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        DUE
                      </th>
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        STATUS
                      </th>
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        PRIORITY
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assignedJobsList.length > 0 ? (
                      assignedJobsList.map((item, idx) => (
                        <tr
                          key={idx}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-3.5 px-4 text-sm font-bold text-slate-900 whitespace-nowrap">
                            {item.job}
                          </td>
                          <td className="py-3.5 px-4 text-sm font-medium text-slate-700 whitespace-nowrap">
                            {item.due}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <Badge variant="status">{item.status}</Badge>
                          </td>
                          <td className="py-3.5 px-4 text-sm font-medium text-slate-700 whitespace-nowrap">
                            {item.priority}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-6 text-center text-sm text-slate-400"
                        >
                          No jobs assigned currently.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* Right Column: Workload + Recent jobs */}
          <div className="lg:col-span-5 space-y-6">
            {/* Card 1: Workload */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-4">
                Workload
              </h2>

              {/* Blue Workload Banner */}
              <div className="rounded-2xl bg-[#dff1fd] p-6 border border-sky-100">
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
                  {selectedMember.workload?.text || "6 of 8 jobs"}
                </div>
                <div className="text-xs sm:text-sm font-medium text-slate-600 mt-1">
                  {selectedMember.workload?.capacityText ||
                    "75% of weekly capacity"}
                </div>

                {/* Progress bar */}
                <div className="w-full h-2 rounded-full bg-white/70 overflow-hidden mt-4">
                  <div
                    className="h-full rounded-full bg-[#0ea5e9] transition-all duration-300"
                    style={{
                      width: `${selectedMember.workload?.percentage || 75}%`,
                    }}
                  />
                </div>

                <div className="text-xs font-semibold text-slate-600 mt-3">
                  {selectedMember.workload?.note ||
                    "2 jobs due today · 1 awaiting approval"}
                </div>
              </div>

              {/* Message button */}
              <button
                type="button"
                onClick={() => {
                  showNotification({
                    status: "info",
                    title: `Message ${firstName}`,
                    message: `Direct messaging channel opened with ${selectedMember.name}.`,
                  });
                }}
                className="w-full mt-4 flex items-center justify-center rounded-2xl border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm py-3 px-4 shadow-2xs transition-colors cursor-pointer"
              >
                Message {firstName}
              </button>
            </Card>

            {/* Card 2: Recent jobs */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-4">
                Recent jobs
              </h2>

              <div className="divide-y divide-slate-100">
                {recentJobsList.length > 0 ? (
                  recentJobsList.map((job, idx) => (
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
                    No recent jobs recorded.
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
  // SCREEN 1: TEAM LIST VIEW
  // ----------------------------------------------------
  const ActionButtons = ({ id }: { id: TeamMemberItem }) => {
    return (
      <ActionButton
        label="Open"
        variant="link"
        className="text-sm font-semibold"
        onClick={() => handleOpenDetail(id)}
      />
    );
  };

  // Plain function returning FilterBar + DynamicTable for one tab
  const renderTabContent = (rows: TeamMemberItem[]) => {
    const tableData = rows.map((m) => ({
      ...m,
      memberDisplay: (
        <div>
          <div className="font-bold text-slate-900 leading-snug">{m.name}</div>
          <div className="text-xs text-slate-400 font-normal mt-0.5">
            {m.email}
          </div>
        </div>
      ),
      statusDisplay: <MemberStatusBadge value={m.status} />,
    }));

    return (
      <div className="space-y-6">
        <Card padding="p-0" className="border-0 shadow-none bg-transparent">
          <FilterBar
            placeholder="Search team by name or email"
            value={query}
            handleChange={(v) => {
              setQuery(v);
              setPage(0);
            }}
          >
            <SelectFields
              label="Role"
              fieldName="role"
              control={filters.control}
              variant="filter"
              placeholder="Role"
              options={roleOptions}
            />

            <SelectFields
              label="Status"
              fieldName="status"
              control={filters.control}
              variant="filter"
              placeholder="Status"
              options={statusOptions}
            />
          </FilterBar>
        </Card>

        <div className="mt-5 w-full min-w-0 overflow-hidden">
          <DynamicTable
            tableHeader={[
              "MEMBER",
              "ROLE",
              "JOBS",
              "CAPACITY",
              "SKILLS",
              "STATUS",
            ]}
            verifyParam={[
              "memberDisplay",
              "role",
              "jobs",
              "capacity",
              "skills",
              "statusDisplay",
            ]}
            data={tableData.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)}
            Action={ActionButtons}
            actionText=""
            count={rows.length}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            fetchList={() => rows}
            itemLabel="members"
          />
        </div>
      </div>
    );
  };

  const activeRows = baseFiltered.filter((m) => m.activeStatus === "Active");
  const inactiveRows = baseFiltered.filter((m) => m.activeStatus === "Inactive");

  const tabsConfig = [
    {
      title: "Active",
      count: members.filter((m) => m.activeStatus === "Active").length,
      component: renderTabContent(activeRows),
    },
    {
      title: "Inactive",
      count: members.filter((m) => m.activeStatus === "Inactive").length,
      component: renderTabContent(inactiveRows),
    },
  ];

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Team
          </h1>
          <p className="mt-1 text-sm text-slate-500 font-medium">
            Technicians and admins with access to IRS Admin.
          </p>
        </div>

        {/* SCREEN 3: Add team member Modal */}
        <div className="flex items-center gap-3">
          <ModalButton
            open={addMemberOpen}
            setOpen={setAddMemberOpen}
            title="Add team member"
            trigger={
              <ActionButton
                icon={<HiPlus className="size-4 stroke-[2.5]" />}
                label="Add member"
                className="shadow-md"
              />
            }
          >
            <form
              onSubmit={addMemberForm.handleSubmit(handleAddMemberSubmit)}
              className="space-y-4"
            >
              <p className="-mt-3 mb-2 text-sm text-slate-500 font-medium">
                They'll get an email invite to IRS Admin
              </p>

              <InputFields
                label="Full name"
                fieldName="name"
                control={addMemberForm.control}
                rules={{ required: "Full name is required" }}
                error={addMemberForm.formState.errors.name}
                placeholder="e.g. Alex Morgan"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputFields
                  label="Email"
                  fieldName="email"
                  control={addMemberForm.control}
                  rules={{ required: "Email is required" }}
                  error={addMemberForm.formState.errors.email}
                  placeholder="name@irsroofing.com"
                />

                <SelectFields
                  label="Role"
                  fieldName="role"
                  control={addMemberForm.control}
                  options={roleOptions}
                  placeholder="Technician"
                />
              </div>

              <ButtonContainer>
                <ActionButton
                  label="Cancel"
                  variant="secondary"
                  onClick={() => setAddMemberOpen(false)}
                />
                <ActionButton label="Send invite" type="submit" />
              </ButtonContainer>
            </form>
          </ModalButton>
        </div>
      </div>

      {/* DynamicTabs component used exactly like in jobs/page.tsx */}
      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}
