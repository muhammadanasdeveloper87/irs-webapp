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
import RoofSectionsForm from '@/components/form-components/RoofSectionsForm';
import { useJobs } from '@/context/JobsContext';
import {
  RoofSectionItem,
  RoofSectionFormInputs,
  RoofSectionFilterInputs,
  RoofSectionBuildingOption,
  RoofSystem,
  RoofCondition,
} from '@/types/RoofSections';
import { buildingsApi } from '@/services/buildings.service';
import {
  roofSectionsApi,
  getApiErrorMessage,
  RoofSectionRecord,
} from '@/services/roof-sections.service';

const ROWS_PER_PAGE = 7;

function toRoofSectionItem(section: RoofSectionRecord): RoofSectionItem {
  const condition = section.condition === 'Good' || section.condition === 'Fair' || section.condition === 'Poor'
    ? section.condition as RoofCondition
    : '';
  return {
    id: section.id,
    buildingId: section.buildingId,
    sectionName: section.label,
    building: section.building.name,
    roofSystem: (section.membrane || 'EPDM') as RoofSystem,
    area: section.squareFeet === null
      ? '—'
      : `${section.squareFeet.toLocaleString('en-US', { maximumFractionDigits: 2 })} sq ft`,
    installYear: section.installYear ? String(section.installYear) : '—',
    condition,
    isArchived: Boolean(section.archivedAt),
  };
}

export default function RoofSectionsPage() {
  const { showNotification } = useJobs();
  const [activeSections, setActiveSections] = useState<RoofSectionItem[]>([]);
  const [archivedSections, setArchivedSections] = useState<RoofSectionItem[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [archivedCount, setArchivedCount] = useState(0);
  const [buildingOptions, setBuildingOptions] = useState<RoofSectionBuildingOption[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<RoofSectionItem | null>(null);

  const filters = useForm<RoofSectionFilterInputs>({
    defaultValues: { buildingId: '', condition: '' },
  });
  const filterValues = useWatch({ control: filters.control });

  const conditionOptions = useMemo(() => [
    { label: 'Good', value: 'Good' },
    { label: 'Fair', value: 'Fair' },
    { label: 'Poor', value: 'Poor' },
  ], []);

  const loadSections = useCallback(async (pageOverride?: number) => {
    setLoading(true);
    setRequestError('');
    const commonQuery = {
      search: query.trim() || undefined,
      buildingId: filterValues.buildingId || undefined,
      condition: (filterValues.condition || undefined) as RoofCondition | undefined,
      page: (pageOverride ?? page) + 1,
      limit: ROWS_PER_PAGE,
    };

    try {
      const [activeResponse, archivedResponse] = await Promise.all([
        roofSectionsApi.list({ ...commonQuery, status: 'active' }),
        roofSectionsApi.list({ ...commonQuery, status: 'archived' }),
      ]);
      setActiveSections(activeResponse.data.map(toRoofSectionItem));
      setArchivedSections(archivedResponse.data.map(toRoofSectionItem));
      setActiveCount(activeResponse.meta.total);
      setArchivedCount(archivedResponse.meta.total);
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [query, filterValues.buildingId, filterValues.condition, page]);

  useEffect(() => {
    let cancelled = false;
    buildingsApi.list({ status: 'active', page: 1, limit: 100 })
      .then((response) => {
        if (cancelled) return;
        const options = response.data
          .filter((building) => building.type === 'ROOFING' || building.type === 'BOTH')
          .map((building) => ({
            label: building.address ? `${building.name} — ${building.address}` : building.name,
            value: building.id,
          }));
        setBuildingOptions(options);
      })
      .catch((error: unknown) => {
        if (!cancelled) setRequestError(getApiErrorMessage(error));
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { void loadSections(); }, [loadSections]);
  useEffect(() => { setPage(0); }, [filterValues.buildingId, filterValues.condition]);

  const openCreate = () => {
    setEditingSection(null);
    setCreateOpen(true);
  };

  const openEdit = (section: RoofSectionItem) => {
    setEditingSection(section);
    setCreateOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setCreateOpen(false);
    setEditingSection(null);
  };

  const handleFormSubmit = async (values: RoofSectionFormInputs) => {
    setSaving(true);
    try {
      if (editingSection) {
        await roofSectionsApi.update(editingSection.id, values);
        showNotification({
          status: 'success',
          title: 'Roof section updated',
          message: `${values.sectionName} has been updated.`,
        });
      } else {
        await roofSectionsApi.create(values);
        showNotification({
          status: 'success',
          title: 'Roof section created',
          message: `${values.sectionName} has been added.`,
        });
      }
      setCreateOpen(false);
      setEditingSection(null);
      setPage(0);
      await loadSections(0);
    } catch (error) {
      showNotification({ status: 'error', title: 'Save failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (section: RoofSectionItem) => {
    if (!window.confirm(`Archive ${section.sectionName}? Its roof record will be kept.`)) return;
    try {
      await roofSectionsApi.archive(section.id);
      showNotification({ status: 'success', title: 'Roof section archived', message: `${section.sectionName} has been archived.` });
      setPage(0);
      await loadSections(0);
    } catch (error) {
      showNotification({ status: 'error', title: 'Archive failed', message: getApiErrorMessage(error) });
    }
  };

  const handleRestore = async (section: RoofSectionItem) => {
    try {
      await roofSectionsApi.restore(section.id);
      showNotification({ status: 'success', title: 'Roof section restored', message: `${section.sectionName} is active again.` });
      setPage(0);
      await loadSections(0);
    } catch (error) {
      showNotification({ status: 'error', title: 'Restore failed', message: getApiErrorMessage(error) });
    }
  };

  const renderTabContent = (rows: RoofSectionItem[], total: number, archived: boolean) => {
    const ActionButtons = ({ id }: { id: RoofSectionItem }) => (
      <div className="flex items-center gap-2">
        <ActionButton
          label="Edit"
          variant="secondary"
          className="rounded-full text-sm"
          onClick={() => openEdit(id)}
          disabled={archived}
        />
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
            placeholder="Search sections or buildings"
            value={query}
            handleChange={(value) => { setQuery(value); setPage(0); }}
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
              label="Condition"
              fieldName="condition"
              control={filters.control}
              variant="filter"
              placeholder="Condition"
              options={conditionOptions}
            />
          </FilterBar>
        </Card>

        {requestError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {requestError}
            <button type="button" onClick={() => void loadSections()} className="ml-2 font-semibold underline">Retry</button>
          </div>
        )}

        <div className="mt-5">
          <DynamicTable
            tableHeader={['SECTION', 'BUILDING', 'SYSTEM', 'AREA', 'INSTALL YEAR', 'CONDITION']}
            verifyParam={['sectionName', 'building', 'roofSystem', 'area', 'installYear', 'condition']}
            data={rows}
            isLoading={loading}
            Action={ActionButtons}
            count={total}
            page={page}
            rowsPerPage={ROWS_PER_PAGE}
            onPageChange={setPage}
            fetchList={() => rows}
            itemLabel="roof sections"
          />
        </div>

        {/* <p className="px-1 text-sm font-medium text-slate-500">
          {loading ? 'Loading roof sections…' : total === 0 ? 'No roof sections found' : `Showing ${page * ROWS_PER_PAGE + 1}–${Math.min((page + 1) * ROWS_PER_PAGE, total)} of ${total} roof sections`}
        </p> */}
      </div>
    );
  };

  const tabsConfig = [
    { title: 'Active', count: activeCount, component: renderTabContent(activeSections, activeCount, false) },
    { title: 'Archived', count: archivedCount, component: renderTabContent(archivedSections, archivedCount, true) },
  ];

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Roof Sections</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">Manage section-level roofing records and conditions.</p>
        </div>
        <ModalButton
          open={createOpen}
          setOpen={(open) => { if (!open) closeForm(); else setCreateOpen(true); }}
          title={editingSection ? 'Edit Roof Section' : 'Add Roof Section'}
          trigger={(
            <ActionButton icon={<HiPlus className="size-4" />} label="Add roof section" className="shadow-md" onClick={openCreate} />
          )}
        >
          <RoofSectionsForm
            initialSection={editingSection}
            isOpen={createOpen}
            isSubmitting={saving}
            buildingOptions={buildingOptions}
            onSubmit={handleFormSubmit}
            onCancel={closeForm}
          />
        </ModalButton>
      </div>

      <DynamicTabs steps={tabsConfig} />
    </div>
  );
}
