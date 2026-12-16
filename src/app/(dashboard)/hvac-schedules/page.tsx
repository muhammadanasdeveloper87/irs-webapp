'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { HiPlus, HiInformationCircle } from 'react-icons/hi2';
import { LuWind } from 'react-icons/lu';
import DynamicTabs from '@/components/DynamicTabs/DynamicTabs';
import FilterBar from '@/components/filterBar/filterBar';
import Card from '@/components/card/Card';
import SelectFields from '@/components/SelectFields';
import ModalButton from '@/components/modalButton/modalButton';
import ActionButton from '@/components/actionButton';
import DynamicTable from '@/components/DynamicTable/DynamicTable';
import HvacSchedulesForm from '@/components/form-components/HvacSchedulesForm';
import { useJobs } from '@/context/JobsContext';
import { hvacUnitsApi, HvacUnitRecord } from '@/services/hvac-units.service';
import {
  hvacSchedulesApi,
  HvacScheduleRecord,
} from '@/services/hvac-schedules.service';
import { getApiErrorMessage } from '@/services/auth.service';
import {
  HvacScheduleItem,
  HvacScheduleFormInputs,
  HvacScheduleFilterInputs,
} from '@/types/HvacSchedules';

const ROWS_PER_PAGE = 7;

type HvacScheduleRow = HvacScheduleItem & {
  unitCell: React.ReactNode;
  endDateCell: React.ReactNode;
  statusCell: React.ReactNode;
};

function toScheduleItem(schedule: HvacScheduleRecord): HvacScheduleItem {
  return {
    id: schedule.id,
    unitId: schedule.unitId,
    unitName: schedule.unitName,
    frequency: schedule.frequency,
    nextVisit: schedule.nextVisit,
    endDate: schedule.endDate,
    status: schedule.status,
  };
}

async function loadAllActiveUnits(): Promise<HvacUnitRecord[]> {
  const firstPage = await hvacUnitsApi.list({ status: 'active', page: 1, limit: 100 });
  if (firstPage.meta.totalPages <= 1) return firstPage.data;

  const remainingPages = await Promise.all(
    Array.from({ length: firstPage.meta.totalPages - 1 }, (_, index) =>
      hvacUnitsApi.list({ status: 'active', page: index + 2, limit: 100 }),
    ),
  );
  return [...firstPage.data, ...remainingPages.flatMap((page) => page.data)];
}

export default function HvacSchedulesPage() {
  const { showNotification } = useJobs();
  const [schedules, setSchedules] = useState<HvacScheduleItem[]>([]);
  const [hvacUnits, setHvacUnits] = useState<HvacUnitRecord[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<HvacScheduleItem | null>(null);

  const filters = useForm<HvacScheduleFilterInputs>({
    defaultValues: { frequency: '', status: '' },
  });
  const filterValues = useWatch({ control: filters.control });

  const frequencyOptions = useMemo(() => [
    { label: 'Monthly', value: 'Monthly' },
    { label: 'Quarterly', value: 'Quarterly' },
    { label: 'Semiannual', value: 'Semiannual' },
    { label: 'Annual', value: 'Annual' },
  ], []);

  const statusOptions = useMemo(() => [
    { label: 'Active', value: 'Active' },
    { label: 'Stopped', value: 'Stopped' },
  ], []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setRequestError('');
    try {
      const [scheduleRecords, activeUnits] = await Promise.all([
        hvacSchedulesApi.listAll(),
        loadAllActiveUnits(),
      ]);
      setSchedules(scheduleRecords.map(toScheduleItem));
      setHvacUnits(activeUnits);
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const unitOptions = useMemo(() => {
    const options = hvacUnits
      .filter((unit) => !unit.archivedAt)
      .map((unit) => ({ label: unit.name, value: unit.id }));

    // Keep the selected unit available when editing an existing schedule whose
    // HVAC unit has since been archived. A different archived unit cannot be selected.
    if (editingSchedule && !options.some((option) => option.value === editingSchedule.unitId)) {
      options.push({ label: editingSchedule.unitName, value: editingSchedule.unitId });
    }
    return options;
  }, [hvacUnits, editingSchedule]);

  const filteredSchedules = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return schedules.filter((schedule) => {
      const matchesFrequency = !filterValues.frequency ||
        schedule.frequency === filterValues.frequency;
      const matchesStatus = !filterValues.status ||
        schedule.status === filterValues.status;
      const matchesQuery = !normalizedQuery ||
        schedule.unitName.toLowerCase().includes(normalizedQuery);
      return matchesFrequency && matchesStatus && matchesQuery;
    });
  }, [schedules, filterValues.frequency, filterValues.status, query]);

  const activeSchedules = filteredSchedules.filter((schedule) => schedule.status === 'Active');
  const stoppedSchedules = filteredSchedules.filter((schedule) => schedule.status === 'Stopped');
  const activeCount = schedules.filter((schedule) => schedule.status === 'Active').length;
  const stoppedCount = schedules.filter((schedule) => schedule.status === 'Stopped').length;

  useEffect(() => {
    setPage(0);
  }, [filterValues.frequency, filterValues.status, query]);

  const handleEdit = (schedule: HvacScheduleItem) => {
    setEditingSchedule(schedule);
    setCreateOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setCreateOpen(false);
    setEditingSchedule(null);
  };

  const handleFormSubmit = async (form: HvacScheduleFormInputs) => {
    setSaving(true);
    try {
      if (editingSchedule) {
        await hvacSchedulesApi.update(editingSchedule.id, form);
        showNotification({
          status: 'success',
          title: 'HVAC schedule updated',
          message: 'The recurring schedule has been updated.',
        });
      } else {
        await hvacSchedulesApi.create(form);
        showNotification({
          status: 'success',
          title: 'HVAC schedule created',
          message: 'The recurring schedule has been created.',
        });
      }
      setCreateOpen(false);
      setEditingSchedule(null);
      setPage(0);
      await loadData();
    } catch (error) {
      showNotification({
        status: 'error',
        title: 'Save failed',
        message: getApiErrorMessage(error),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStop = async (schedule: HvacScheduleItem) => {
    try {
      await hvacSchedulesApi.stop(schedule.id);
      showNotification({
        status: 'success',
        title: 'Schedule stopped',
        message: `${schedule.unitName} recurring schedule has been stopped.`,
      });
      setPage(0);
      await loadData();
    } catch (error) {
      showNotification({ status: 'error', title: 'Stop failed', message: getApiErrorMessage(error) });
    }
  };

  const handleResume = async (schedule: HvacScheduleItem) => {
    try {
      await hvacSchedulesApi.resume(schedule.id);
      showNotification({
        status: 'success',
        title: 'Schedule resumed',
        message: `${schedule.unitName} recurring schedule is active again.`,
      });
      setPage(0);
      await loadData();
    } catch (error) {
      showNotification({ status: 'error', title: 'Resume failed', message: getApiErrorMessage(error) });
    }
  };

  const toRows = (items: HvacScheduleItem[]): HvacScheduleRow[] => items.map((schedule) => ({
    ...schedule,
    unitCell: (
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
          <LuWind className="size-4" />
        </span>
        <span className="font-bold text-slate-900">{schedule.unitName}</span>
      </div>
    ),
    endDateCell: (
      <span className="text-slate-500">{schedule.endDate ?? 'No end date'}</span>
    ),
    statusCell: schedule.status === 'Active'
      ? <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">Active</span>
      : <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">Stopped</span>,
  }));

  const renderTabContent = (items: HvacScheduleItem[], statusLabel: 'active' | 'stopped') => {
    const rows = toRows(items);
    const visibleRows = rows.slice(page * ROWS_PER_PAGE, page * ROWS_PER_PAGE + ROWS_PER_PAGE);
    const ActionButtons = ({ id }: { id: HvacScheduleItem }) => (
      <div className="flex items-center gap-2">
        <ActionButton
          label="Edit"
          variant="secondary"
          className="rounded-full text-sm"
          onClick={() => handleEdit(id)}
        />
        {id.status === 'Active' ? (
          <ActionButton
            label="Stop"
            variant="secondary"
            className="rounded-full border-red-200 text-sm text-red-600"
            onClick={() => void handleStop(id)}
          />
        ) : (
          <ActionButton
            label="Resume"
            variant="secondary"
            className="rounded-full text-sm"
            onClick={() => void handleResume(id)}
          />
        )}
      </div>
    );

    return (
      <div className="space-y-6">
        <Card padding="p-0" className="border-0 bg-transparent shadow-none">
          <FilterBar
            placeholder="Search by HVAC unit"
            value={query}
            handleChange={setQuery}
          >
            <SelectFields
              label="Frequency"
              fieldName="frequency"
              control={filters.control}
              variant="filter"
              placeholder="Frequency"
              options={frequencyOptions}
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

        <div className="mt-5">
          <DynamicTable
            tableHeader={['HVAC UNIT', 'FREQUENCY', 'NEXT VISIT', 'END DATE', 'STATUS']}
            verifyParam={['unitCell', 'frequency', 'nextVisit', 'endDateCell', 'statusCell']}
            data={visibleRows}
            Action={ActionButtons}
            count={rows.length}
            page={page}
            rowsPerPage={ROWS_PER_PAGE}
            onPageChange={setPage}
            fetchList={() => { void loadData(); }}
            isLoading={loading}
            itemLabel="HVAC schedules"
          />
          {!loading && rows.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              No {statusLabel} HVAC schedules found.
            </p>
          )}
        </div>
      </div>
    );
  };

  const tabsConfig = [
    { title: 'Active', count: activeCount, component: renderTabContent(activeSchedules, 'active') },
    { title: 'Stopped', count: stoppedCount, component: renderTabContent(stoppedSchedules, 'stopped') },
  ];

  const openCreate = () => {
    setEditingSchedule(null);
    setCreateOpen(true);
  };

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            HVAC Recurring Schedules
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Configure repeat PM visits, next visit and optional end date.
          </p>
        </div>

        <ModalButton
          open={createOpen}
          setOpen={setCreateOpen}
          title={editingSchedule ? 'Edit HVAC Schedule' : 'Create HVAC Schedule'}
          trigger={(
            <ActionButton
              icon={<HiPlus className="size-4" />}
              label="Create schedule"
              className="shadow-md"
              onClick={openCreate}
            />
          )}
        >
          <HvacSchedulesForm
            initialSchedule={editingSchedule}
            unitOptions={unitOptions}
            isOpen={createOpen}
            isSubmitting={saving}
            onSubmit={handleFormSubmit}
            onCancel={closeForm}
          />
        </ModalButton>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm font-medium text-slate-600">
        <HiInformationCircle className="size-5 shrink-0 text-sky-600" />
        <p>
          Prototype models recurring schedule settings; it does not automatically generate future jobs in the background.
        </p>
      </div>

      {requestError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {requestError}
          <button type="button" onClick={() => void loadData()} className="ml-3 font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}
