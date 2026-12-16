'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { HiPlus } from 'react-icons/hi2';
import DynamicTabs from '@/components/DynamicTabs/DynamicTabs';
import FilterBar from '@/components/filterBar/filterBar';
import Card from '@/components/card/Card';
import SelectFields from '@/components/SelectFields';
import ModalButton from '@/components/modalButton/modalButton';
import ActionButton from '@/components/actionButton';
import DynamicTable from '@/components/DynamicTable/DynamicTable';
import HvacUnitsForm from '@/components/form-components/HvacUnitsForm';
import { useJobs } from '@/context/JobsContext';
import {
  HvacUnitBuildingOption,
  HvacUnitFilterInputs,
  HvacUnitFormInputs,
  HvacUnitItem,
  MaintenancePlan,
} from '@/types/HvacUnits';
import { buildingsApi } from '@/services/buildings.service';
import {
  getApiErrorMessage,
  hvacUnitsApi,
  HvacUnitRecord,
} from '@/services/hvac-units.service';

const ROWS_PER_PAGE = 7;

function toHvacUnitItem(unit: HvacUnitRecord): HvacUnitItem {
  const furnaceEfficiency = unit.furnaceType ? Number(unit.furnaceType) : null;
  const plan = ['Monthly', 'Quarterly', 'Semiannual', 'Annual'].includes(unit.maintenancePlan ?? '')
    ? unit.maintenancePlan as MaintenancePlan
    : null;

  return {
    id: unit.id,
    buildingId: unit.buildingId,
    unitName: unit.name,
    building: unit.building.name,
    equipmentType: unit.equipmentType ?? '—',
    furnaceType: unit.furnaceType,
    furnaceEfficiency: Number.isFinite(furnaceEfficiency) ? furnaceEfficiency : null,
    maintenancePlan: plan,
    location: unit.location,
    notes: unit.notes,
    isArchived: Boolean(unit.archivedAt),
  };
}

type HvacUnitRow = HvacUnitItem & {
  unitCell: React.ReactNode;
  furnaceCell: React.ReactNode;
  planCell: React.ReactNode;
  statusCell: React.ReactNode;
};

export default function HvacUnitsPage() {
  const { showNotification } = useJobs();
  const [activeUnits, setActiveUnits] = useState<HvacUnitItem[]>([]);
  const [archivedUnits, setArchivedUnits] = useState<HvacUnitItem[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [archivedCount, setArchivedCount] = useState(0);
  const [buildingOptions, setBuildingOptions] = useState<HvacUnitBuildingOption[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<HvacUnitItem | null>(null);

  const filters = useForm<HvacUnitFilterInputs>({
    defaultValues: { buildingId: '', plan: '' },
  });
  const filterValues = useWatch({ control: filters.control });

  const planOptions = useMemo(() => [
    { label: 'Monthly', value: 'Monthly' },
    { label: 'Quarterly', value: 'Quarterly' },
    { label: 'Semiannual', value: 'Semiannual' },
    { label: 'Annual', value: 'Annual' },
  ], []);

  const loadUnits = useCallback(async (pageOverride?: number) => {
    setLoading(true);
    setRequestError('');
    const commonQuery = {
      search: query.trim() || undefined,
      buildingId: filterValues.buildingId || undefined,
      maintenancePlan: (filterValues.plan || undefined) as MaintenancePlan | undefined,
      page: (pageOverride ?? page) + 1,
      limit: ROWS_PER_PAGE,
    };

    try {
      const [activeResponse, archivedResponse] = await Promise.all([
        hvacUnitsApi.list({ ...commonQuery, status: 'active' }),
        hvacUnitsApi.list({ ...commonQuery, status: 'archived' }),
      ]);
      setActiveUnits(activeResponse.data.map(toHvacUnitItem));
      setArchivedUnits(archivedResponse.data.map(toHvacUnitItem));
      setActiveCount(activeResponse.meta.total);
      setArchivedCount(archivedResponse.meta.total);
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [query, filterValues.buildingId, filterValues.plan, page]);

  useEffect(() => {
    let cancelled = false;
    buildingsApi.list({ status: 'active', page: 1, limit: 100 })
      .then((response) => {
        if (cancelled) return;
        setBuildingOptions(response.data
          .filter((building) => building.type === 'HVAC' || building.type === 'BOTH')
          .map((building) => ({
            label: building.address
              ? `${building.name} — ${building.address}`
              : building.name,
            value: building.id,
          })));
      })
      .catch((error: unknown) => {
        if (!cancelled) setRequestError(getApiErrorMessage(error));
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { void loadUnits(); }, [loadUnits]);
  useEffect(() => { setPage(0); }, [query, filterValues.buildingId, filterValues.plan]);

  const openCreate = () => {
    setEditingUnit(null);
    setCreateOpen(true);
  };

  const openEdit = (unit: HvacUnitItem) => {
    setEditingUnit(unit);
    setCreateOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setCreateOpen(false);
    setEditingUnit(null);
  };

  const handleFormSubmit = async (values: HvacUnitFormInputs) => {
    setSaving(true);
    try {
      if (editingUnit) {
        await hvacUnitsApi.update(editingUnit.id, values);
        showNotification({
          status: 'success',
          title: 'HVAC unit updated',
          message: `${values.unitName} has been updated.`,
        });
      } else {
        await hvacUnitsApi.create(values);
        showNotification({
          status: 'success',
          title: 'HVAC unit created',
          message: `${values.unitName} has been added.`,
        });
      }
      setCreateOpen(false);
      setEditingUnit(null);
      setPage(0);
      await loadUnits(0);
    } catch (error) {
      showNotification({ status: 'error', title: 'Save failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (unit: HvacUnitItem) => {
    if (!window.confirm(`Archive ${unit.unitName}? Its equipment history will be retained.`)) return;
    try {
      await hvacUnitsApi.archive(unit.id);
      showNotification({ status: 'success', title: 'HVAC unit archived', message: `${unit.unitName} has been archived.` });
      setPage(0);
      await loadUnits(0);
    } catch (error) {
      showNotification({ status: 'error', title: 'Archive failed', message: getApiErrorMessage(error) });
    }
  };

  const handleRestore = async (unit: HvacUnitItem) => {
    try {
      await hvacUnitsApi.restore(unit.id);
      showNotification({ status: 'success', title: 'HVAC unit restored', message: `${unit.unitName} is active again.` });
      setPage(0);
      await loadUnits(0);
    } catch (error) {
      showNotification({ status: 'error', title: 'Restore failed', message: getApiErrorMessage(error) });
    }
  };

  const toRows = (units: HvacUnitItem[]): HvacUnitRow[] => units.map((unit) => ({
    ...unit,
    unitCell: (
      <div className="flex items-center gap-3">
        <span className="flex size-8 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
          <span aria-hidden="true" className="text-sm">HV</span>
        </span>
        <div>
          <div className="font-bold text-slate-900">{unit.unitName}</div>
          {unit.location && <div className="mt-0.5 text-xs text-slate-400">{unit.location}</div>}
        </div>
      </div>
    ),
    furnaceCell: unit.furnaceEfficiency === null
      ? <span className="text-slate-400">—</span>
      : (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900">{unit.furnaceEfficiency}%</span>
          <div className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-sky-500" style={{ width: `${unit.furnaceEfficiency}%` }} />
          </div>
        </div>
      ),
    planCell: unit.maintenancePlan
      ? <span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-600">{unit.maintenancePlan}</span>
      : <span className="text-slate-400">Not set</span>,
    statusCell: unit.isArchived
      ? <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">Archived</span>
      : <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">Active</span>,
  }));

  const renderTabContent = (units: HvacUnitItem[], total: number, archived: boolean) => {
    const rows = toRows(units);
    const ActionButtons = ({ id }: { id: HvacUnitItem }) => (
      <div className="flex items-center gap-2">
        {!archived && (
          <ActionButton
            label="Edit"
            variant="secondary"
            className="rounded-full text-sm"
            onClick={() => openEdit(id)}
          />
        )}
        {archived ? (
          <ActionButton
            label="Restore"
            variant="secondary"
            className="rounded-full text-sm"
            onClick={() => void handleRestore(id)}
          />
        ) : (
          <ActionButton
            label="Archive"
            variant="secondary"
            className="rounded-full text-sm"
            onClick={() => void handleArchive(id)}
          />
        )}
      </div>
    );

    return (
      <div className="space-y-6">
        <Card padding="p-0" className="border-0 bg-transparent shadow-none">
          <FilterBar
            placeholder="Search units, buildings, locations or equipment"
            value={query}
            handleChange={(value) => {
              setQuery(value);
              setPage(0);
            }}
          >
            <SelectFields
              label="Building"
              fieldName="buildingId"
              control={filters.control}
              variant="filter"
              placeholder="Building"
              options={buildingOptions}
            />
            <SelectFields
              label="Plan"
              fieldName="plan"
              control={filters.control}
              variant="filter"
              placeholder="Plan"
              options={planOptions}
            />
          </FilterBar>
        </Card>

        {requestError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {requestError}
            <button type="button" onClick={() => void loadUnits()} className="ml-3 font-semibold underline">Retry</button>
          </div>
        )}

        <div className="mt-5">
          <DynamicTable
            tableHeader={['UNIT', 'BUILDING', 'EQUIPMENT', 'FURNACE', 'PLAN', 'STATUS']}
            verifyParam={['unitCell', 'building', 'equipmentType', 'furnaceCell', 'planCell', 'statusCell']}
            data={rows}
            Action={ActionButtons}
            count={total}
            page={page}
            rowsPerPage={ROWS_PER_PAGE}
            onPageChange={setPage}
            fetchList={() => { void loadUnits(); }}
            isLoading={loading}
            itemLabel="HVAC units"
          />
          {!loading && rows.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              No {archived ? 'archived' : 'active'} HVAC units found.
            </p>
          )}
        </div>
      </div>
    );
  };

  const tabsConfig = [
    { title: 'Active', count: activeCount, component: renderTabContent(activeUnits, activeCount, false) },
    { title: 'Archived', count: archivedCount, component: renderTabContent(archivedUnits, archivedCount, true) },
  ];

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">HVAC Units</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">Equipment specs, maintenance plans and unit records.</p>
        </div>
        <ModalButton
          open={createOpen}
          setOpen={setCreateOpen}
          title={editingUnit ? 'Edit HVAC Unit' : 'Add HVAC Unit'}
          trigger={(
            <ActionButton
              icon={<HiPlus className="size-4" />}
              label="Add HVAC unit"
              className="shadow-md"
              onClick={openCreate}
            />
          )}
        >
          <HvacUnitsForm
            key={editingUnit?.id ?? 'new-hvac-unit'}
            initialUnit={editingUnit}
            buildingOptions={buildingOptions}
            isOpen={createOpen}
            isSubmitting={saving}
            onSubmit={handleFormSubmit}
            onCancel={closeForm}
          />
        </ModalButton>
      </div>

      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}
