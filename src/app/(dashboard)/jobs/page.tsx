"use client";
import React, { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useRouter } from "next/navigation";
import DynamicTabs from "@/components/DynamicTabs/DynamicTabs";
import FilterBar from "@/components/filterBar/filterBar";
import Card from "@/components/card/Card";
import SelectFields from "@/components/SelectFields";
import ModalButton from "@/components/modalButton/modalButton";
import ActionButton from "@/components/actionButton";
import { useJobs, jobMetadata, jobTypes, jobStatuses } from "@/context/JobsContext";
import { JobItem } from "@/utils/lists";
import DynamicTable from "@/components/DynamicTable/DynamicTable";
import JobsForm from "@/components/form-components/JobsForm";
import { TbClipboardText } from "react-icons/tb";

interface FilterFormInputs {
  status: string;
  assignee: string;
  client: string;
}

export default function JobsPage() {
  const { jobs, setJobs, showNotification } = useJobs();

  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);

  const filters = useForm<FilterFormInputs>({
    defaultValues: { status: "", assignee: "", client: "" },
  });

  const filterValues = useWatch({ control: filters.control });

  const assignees = useMemo(() => {
    const names = new Set(jobs.flatMap((j) => j.assigned.map((a) => a.name)));
    return Array.from(names).map((name) => ({ label: name, value: name }));
  }, [jobs]);

  const clients = useMemo(() => {
    const clientSet = new Set(jobs.map((j) => j.client));
    return Array.from(clientSet).map((name) => ({ label: name, value: name }));
  }, [jobs]);

  const baseFiltered = useMemo(() => {
    return jobs.filter((j) => {
      const matchesStatus = !filterValues.status || j.status === filterValues.status;
      const matchesAssignee =
        !filterValues.assignee || j.assigned.some((a) => a.name === filterValues.assignee);
      const matchesClient = !filterValues.client || j.client === filterValues.client;
      const matchesQuery =
        !query ||
        `${j.reference} ${j.client} ${j.location} ${j.type}`
          .toLowerCase()
          .includes(query.toLowerCase());

      return matchesStatus && matchesAssignee && matchesClient && matchesQuery;
    });
  }, [jobs, filterValues.status, filterValues.assignee, filterValues.client, query]);


  const renderTabContent = (rows: JobItem[]) => (
    <div className="space-y-6">
      <Card padding="p-0" className="border-0 shadow-none bg-transparent">
        <FilterBar
          placeholder="Search by reference, client, building"
          value={query}
          handleChange={(v) => {
            setQuery(v);
            setPage(0);
          }}
        >
          <SelectFields label="Status" fieldName="status" control={filters.control} variant="filter" placeholder="Status" options={jobStatuses.map((x) => ({ label: x, value: x }))} />

          <SelectFields label="Assignee" fieldName="assignee" control={filters.control} variant="filter" placeholder="Assignee" options={assignees} />

          <SelectFields label="Client" fieldName="client" control={filters.control} variant="filter" placeholder="Client" options={clients} />
        </FilterBar>
      </Card>
      <div className="mt-5">
        <DynamicTable
          tableHeader={["REFERENCE", "TYPE", "LOCATION", "ASSIGNED", "STATUS", "UPDATED"]}
          verifyParam={["reference", "type", "location", "assigned", "status", "updated"]}
          data={rows.slice(page * 7, page * 7 + 7)}
          Action={ActionButtons}
          count={rows.length}
          page={page}
          rowsPerPage={7}
          onPageChange={setPage}
          fetchList={() => rows} // Placeholder for fetchList function
        />
      </div>
    </div>
  );

  const tabsConfig = ["All", ...jobTypes].map((jobTypes) => ({
    title: jobTypes,
    count: jobMetadata.countsByType[jobTypes as keyof typeof jobMetadata.countsByType],
    component: renderTabContent(
      jobTypes === "All" ? baseFiltered : baseFiltered.filter((j) => j.type === jobTypes)
    ),
  }));

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Jobs
          </h1>
          <p className="mt-1 text-sm text-slate-500 font-medium">
            All jobs across Roofing and HVAC
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ActionButton
            label="Archived"
            variant="secondary"
            className="rounded-full shadow-sm"
          />
          <ModalButton
            open={createOpen}
            setOpen={setCreateOpen}
            title="Quick Create Job"
            trigger={
              <ActionButton
                icon={<TbClipboardText className="size-6" />}
                label="Quick create"
                className="shadow-md"
              />
            }
          >
            <JobsForm setJobs={setJobs} jobs={jobs} showNotification={showNotification} setCreateOpen={setCreateOpen} />
          </ModalButton>
        </div>
      </div>
      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}

const ActionButtons = ({ id }) => {
  const router = useRouter();
  return (
    <div className="">
      <ActionButton
        label="Open"
        variant="link"
        className="text-sm font-semibold"
        onClick={() => router.push(`/jobs/${id.reference}`)}
      />
    </div>
  );
}