'use client';

import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import SelectFields from '../SelectFields';
import InputFields from '../InputFields';
import ButtonContainer from '../buttonContainer';
import ActionButton from '../actionButton';
import {
  HvacUnitBuildingOption,
  HvacUnitFormInputs,
  HvacUnitItem,
} from '@/types/HvacUnits';

interface HvacUnitsFormProps {
  initialUnit?: HvacUnitItem | null;
  buildingOptions: HvacUnitBuildingOption[];
  isOpen: boolean;
  isSubmitting?: boolean;
  onSubmit: (form: HvacUnitFormInputs) => void;
  onCancel: () => void;
}

const defaultValues: HvacUnitFormInputs = {
  buildingId: '',
  unitName: '',
  equipmentType: '',
  furnaceType: '',
  maintenancePlan: '',
  location: '',
  notes: '',
};

const furnaceTypeOptions = [
  { label: '80% Efficiency', value: '80' },
  { label: '90% Efficiency', value: '90' },
  { label: '95% Efficiency', value: '95' },
];

const planOptions = [
  { label: 'Monthly', value: 'Monthly' },
  { label: 'Quarterly', value: 'Quarterly' },
  { label: 'Semiannual', value: 'Semiannual' },
  { label: 'Annual', value: 'Annual' },
];

export default function HvacUnitsForm({
  initialUnit,
  buildingOptions,
  isOpen,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: HvacUnitsFormProps) {
  const form = useForm<HvacUnitFormInputs>({ defaultValues });

  useEffect(() => {
    if (!isOpen) return;

    if (initialUnit) {
      form.reset({
        buildingId: initialUnit.buildingId,
        unitName: initialUnit.unitName,
        equipmentType: initialUnit.equipmentType,
        furnaceType: initialUnit.furnaceType ?? '',
        maintenancePlan: initialUnit.maintenancePlan ?? '',
        location: initialUnit.location ?? '',
        notes: initialUnit.notes ?? '',
      });
    } else {
      form.reset(defaultValues);
    }
  }, [isOpen, initialUnit, form.reset]);

  const handleSubmit = (values: HvacUnitFormInputs) => {
    onSubmit(values);
  };

  return (
    <div>
      <div className="mb-5">
        <p className="text-sm font-medium text-slate-500">
          {initialUnit ? 'Update HVAC unit details.' : 'Add equipment to an HVAC-enabled building.'}
        </p>
      </div>

      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectFields
            label="Building"
            fieldName="buildingId"
            control={form.control}
            options={buildingOptions}
            placeholder="Select HVAC building"
            error={form.formState.errors.buildingId}
            rules={{ required: 'Building is required' }}
            disabled={isSubmitting}
          />

          <InputFields
            label="Unit Name"
            fieldName="unitName"
            control={form.control}
            placeholder="e.g. RTU-01"
            error={form.formState.errors.unitName}
            rules={{ required: 'Unit name is required' }}
            disabled={isSubmitting}
          />

          <InputFields
            label="Equipment Type"
            fieldName="equipmentType"
            control={form.control}
            placeholder="e.g. Rooftop Unit"
            error={form.formState.errors.equipmentType}
            rules={{ required: 'Equipment type is required' }}
            disabled={isSubmitting}
          />

          <SelectFields
            label="Furnace Efficiency"
            fieldName="furnaceType"
            control={form.control}
            placeholder="Select efficiency (optional)"
            options={furnaceTypeOptions}
            disabled={isSubmitting}
          />

          <SelectFields
            label="Maintenance Plan"
            fieldName="maintenancePlan"
            control={form.control}
            placeholder="Select plan (optional)"
            options={planOptions}
            disabled={isSubmitting}
          />

          <InputFields
            label="Unit Location"
            fieldName="location"
            control={form.control}
            placeholder="e.g. Roof — north wing"
            disabled={isSubmitting}
          />

          <div className="sm:col-span-2">
            <InputFields
              label="Notes"
              fieldName="notes"
              control={form.control}
              placeholder="Optional equipment notes"
              disabled={isSubmitting}
              maxLength={2000}
            />
          </div>
        </div>

        <ButtonContainer>
          <ActionButton
            label="Cancel"
            variant="secondary"
            onClick={onCancel}
            disabled={isSubmitting}
          />
          <ActionButton
            label={initialUnit ? 'Save Changes' : 'Add HVAC Unit'}
            type="submit"
            isLoading={isSubmitting}
          />
        </ButtonContainer>
      </form>
    </div>
  );
}
