"use client";

import React, { useEffect } from "react";
import { useForm } from "react-hook-form";

import SelectFields from "../SelectFields";
import InputFields from "../InputFields";
import ButtonContainer from "../buttonContainer";
import ActionButton from "../actionButton";

import { HvacUnitItem, HvacUnitFormInputs } from "@/types/HvacUnits";

interface HvacUnitsFormProps {
  initialUnit?: HvacUnitItem | null;
  isOpen: boolean;
  onSubmit: (form: HvacUnitFormInputs) => void;
  onCancel: () => void;
}

const defaultValues: HvacUnitFormInputs = {
  building: "",
  unitName: "",
  equipmentType: "",
  furnaceType: "",
  maintenancePlan: "" as HvacUnitFormInputs["maintenancePlan"],
};

const furnaceTypeOptions = [
  { label: "80% Efficiency", value: "80" },
  { label: "90% Efficiency", value: "90" },
  { label: "95% Efficiency", value: "95" },
];

const planOptions = [
  { label: "Monthly", value: "Monthly" },
  { label: "Quarterly", value: "Quarterly" },
  { label: "Semiannual", value: "Semiannual" },
  { label: "Annual", value: "Annual" },
];

export default function HvacUnitsForm({
  initialUnit,
  isOpen,
  onSubmit,
  onCancel,
}: HvacUnitsFormProps) {
  const create = useForm<HvacUnitFormInputs>({
    defaultValues,
  });

  // Populate form when editing or reset when creating
  useEffect(() => {
    if (!isOpen) return;

    if (initialUnit) {
      create.reset({
        building: initialUnit.building,
        unitName: initialUnit.unitName,
        equipmentType: initialUnit.equipmentType,
        furnaceType: String(initialUnit.furnaceEfficiency),
        maintenancePlan: initialUnit.maintenancePlan,
      });
    } else {
      create.reset(defaultValues);
    }
  }, [isOpen, initialUnit, create.reset]);

  const handleSubmit = (form: HvacUnitFormInputs) => {
    onSubmit(form);
    create.reset(defaultValues);
  };

  return (
    <div>
      <div className="mb-5">
        <p className="text-sm text-slate-500 font-medium">
          {initialUnit ? "Update HVAC Unit Details" : "Create a HVAC Unit."}
        </p>
      </div>

      <form
        onSubmit={create.handleSubmit(handleSubmit)}
        className="space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Building */}
          <InputFields
            label="Building"
            fieldName="building"
            control={create.control}
            placeholder="412 Harbor Rd"
            error={create.formState.errors.building}
            rules={{
              required: "Building is required",
            }}
          />

          {/* Unit Name */}
          <InputFields
            label="Unit Name"
            fieldName="unitName"
            control={create.control}
            placeholder="RTU-01"
            error={create.formState.errors.unitName}
            rules={{
              required: "Unit name is required",
            }}
          />

          {/* Equipment Type */}
          <InputFields
            label="Equipment Type"
            fieldName="equipmentType"
            control={create.control}
            placeholder="Write type"
            error={create.formState.errors.equipmentType}
            rules={{
              required: "Equipment type is required",
            }}
          />

          {/* Furnace Type */}
          <SelectFields
            label="Furnace Type"
            fieldName="furnaceType"
            control={create.control}
            placeholder="Select Furnace type"
            options={furnaceTypeOptions}
          />

          {/* Maintenance Plan (full width) */}
          <div className="sm:col-span-2">
            <SelectFields
              label="Maintenance Plan"
              fieldName="maintenancePlan"
              control={create.control}
              placeholder="Select Plan"
              options={planOptions}
            />
          </div>
        </div>

        <ButtonContainer>
          <ActionButton
            label="Cancel"
            variant="secondary"
            onClick={onCancel}
          />

          <ActionButton
            label={initialUnit ? "Save Changes" : "Add"}
            type="submit"
          />
        </ButtonContainer>
      </form>
    </div>
  );
}