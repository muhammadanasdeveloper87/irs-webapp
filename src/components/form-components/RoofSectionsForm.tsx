'use client';

import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import SelectFields from '../SelectFields';
import InputFields from '../InputFields';
import ButtonContainer from '../buttonContainer';
import ActionButton from '../actionButton';
import {
  RoofSectionItem,
  RoofSectionFormInputs,
  RoofSectionBuildingOption,
} from '@/types/RoofSections';

interface RoofSectionsFormProps {
  initialSection?: RoofSectionItem | null;
  isOpen: boolean;
  isSubmitting?: boolean;
  buildingOptions: RoofSectionBuildingOption[];
  onSubmit: (form: RoofSectionFormInputs) => void | Promise<void>;
  onCancel: () => void;
}

const defaultValues: RoofSectionFormInputs = {
  buildingId: '',
  sectionName: '',
  roofSystem: 'EPDM',
  squareFeet: '',
  installYear: '',
  condition: '',
};

const roofSystemOptions = [
  { label: 'EPDM', value: 'EPDM' },
  { label: 'Shingle', value: 'Shingle' },
  { label: 'BUR', value: 'BUR' },
  { label: 'TPO', value: 'TPO' },
];

const conditionOptions = [
  { label: 'Good', value: 'Good' },
  { label: 'Fair', value: 'Fair' },
  { label: 'Poor', value: 'Poor' },
];

const currentYear = new Date().getFullYear();
const installYearOptions = Array.from({ length: 40 }, (_, index) => {
  const year = String(currentYear - index);
  return { label: year, value: year };
});

export default function RoofSectionsForm({
  initialSection,
  isOpen,
  isSubmitting = false,
  buildingOptions,
  onSubmit,
  onCancel,
}: RoofSectionsFormProps) {
  const form = useForm<RoofSectionFormInputs>({ defaultValues });
  const { reset } = form;

  useEffect(() => {
    if (!isOpen) return;
    if (initialSection) {
      reset({
        buildingId: initialSection.buildingId,
        sectionName: initialSection.sectionName,
        roofSystem: initialSection.roofSystem,
        squareFeet: initialSection.area.replace(/[^\d.]/g, ''),
        installYear: initialSection.installYear,
        condition: initialSection.condition,
      });
    } else {
      reset(defaultValues);
    }
  }, [isOpen, initialSection, reset]);

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
      <p className="-mt-2 text-sm font-medium text-slate-500">
        {initialSection ? 'Update the roof section details.' : 'Create a roof section and link it to an active roofing building.'}
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectFields
          label="Building"
          fieldName="buildingId"
          control={form.control}
          options={buildingOptions}
          placeholder="Select building"
          error={form.formState.errors.buildingId}
          rules={{ required: 'Building is required' }}
          disabled={isSubmitting || buildingOptions.length === 0}
        />

        <InputFields
          label="Section Name"
          fieldName="sectionName"
          control={form.control}
          placeholder="e.g. Main Roof, Section A"
          error={form.formState.errors.sectionName}
          rules={{ required: 'Section name is required', maxLength: { value: 120, message: 'Use 120 characters or fewer' } }}
          disabled={isSubmitting}
        />

        <SelectFields
          label="Roof System"
          fieldName="roofSystem"
          control={form.control}
          options={roofSystemOptions}
          placeholder="Select roof system"
          rules={{ required: 'Roof system is required' }}
          error={form.formState.errors.roofSystem}
          disabled={isSubmitting}
        />

        <InputFields
          label="Square Feet"
          fieldName="squareFeet"
          control={form.control}
          placeholder="e.g. 5000"
          error={form.formState.errors.squareFeet}
          rules={{
            required: 'Square feet is required',
            validate: (value) => (/^\d{1,12}(\.\d{1,2})?$/.test(value) && Number(value) > 0) || 'Enter a positive number (up to 2 decimal places)',
          }}
          disabled={isSubmitting}
          inputMode="decimal"
        />

        <SelectFields
          label="Install Year"
          fieldName="installYear"
          control={form.control}
          options={installYearOptions}
          placeholder="Select year (optional)"
          disabled={isSubmitting}
        />

        <SelectFields
          label="Condition"
          fieldName="condition"
          control={form.control}
          options={conditionOptions}
          placeholder="Select condition (optional)"
          disabled={isSubmitting}
        />
      </div>

      {buildingOptions.length === 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No active Roofing or Roofing + HVAC buildings are available. Create or activate a suitable building first.
        </p>
      )}

      <ButtonContainer>
        <ActionButton label="Cancel" variant="secondary" onClick={onCancel} disabled={isSubmitting} />
        <ActionButton
          label={initialSection ? 'Save Changes' : 'Create Roof Section'}
          type="submit"
          isLoading={isSubmitting}
          disabled={buildingOptions.length === 0}
        />
      </ButtonContainer>
    </form>
  );
}
