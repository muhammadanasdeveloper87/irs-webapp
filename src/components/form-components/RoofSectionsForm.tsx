
"use client";

import React, { useEffect } from "react";
import { useForm } from "react-hook-form";

import SelectFields from "../SelectFields";
import InputFields from "../InputFields";
import ButtonContainer from "../buttonContainer";
import ActionButton from "../actionButton";

import {
  RoofSectionItem,
  RoofSectionFormInputs,
} from "@/types/RoofSections";

interface RoofSectionsFormProps {
  initialSection?: RoofSectionItem | null;
  isOpen: boolean;
  onSubmit: (form: RoofSectionFormInputs) => void;
  onCancel: () => void;
}

const defaultValues: RoofSectionFormInputs = {
  building: "",
  sectionName: "",
  roofSystem: "EPDM",
  squareFeet: "",
  installYear: "",
  condition: "" as RoofSectionFormInputs["condition"],
};

const sectionOptions = [
  { label: "Section A", value: "Section A" },
  { label: "Section B", value: "Section B" },
  { label: "Section C", value: "Section C" },
  { label: "Main Roof", value: "Main Roof" },
  { label: "Warehouse Roof", value: "Warehouse Roof" },
];

const roofSystemOptions = [
  { label: "EPDM", value: "EPDM" },
  { label: "Shingle", value: "Shingle" },
  { label: "BUR", value: "BUR" },
  { label: "TPO", value: "TPO" },
];

const conditionOptions = [
  { label: "Good", value: "Good" },
  { label: "Fair", value: "Fair" },
  { label: "Poor", value: "Poor" },
];

const currentYear = new Date().getFullYear();

const installYearOptions = Array.from(
  { length: 40 },
  (_, index) => {
    const year = String(currentYear - index);

    return {
      label: year,
      value: year,
    };
  }
);

export default function RoofSectionsForm({
  initialSection,
  isOpen,
  onSubmit,
  onCancel,
}: RoofSectionsFormProps) {

  const create = useForm<RoofSectionFormInputs>({
    defaultValues,
  });

  // Populate form when editing or reset when creating
  useEffect(() => {
    if (!isOpen) return;

    if (initialSection) {
      create.reset({
        building: initialSection.building,
        sectionName: initialSection.sectionName,
        roofSystem: initialSection.roofSystem,
        squareFeet: initialSection.area.replace(/\D/g, ""),
        installYear: initialSection.installYear,
        condition: initialSection.condition,
      });
    } else {
      create.reset(defaultValues);
    }
  }, [isOpen, initialSection, create.reset]);

  const handleSubmit = (form: RoofSectionFormInputs) => {
    onSubmit(form);
    create.reset(defaultValues);
  };

  return (
    <div>
      <div className="mb-5">
        <p className="text-sm text-slate-500 font-medium">
          {initialSection
            ? "Update Roof Section Details"
            : "Create a Roof Section"}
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

          {/* Section Name */}
          <SelectFields
            label="Section Name"
            fieldName="sectionName"
            control={create.control}
            placeholder="Select client"
            options={sectionOptions}
          />

          {/* Roof System */}
          <SelectFields
            label="Roof System"
            fieldName="roofSystem"
            control={create.control}
            placeholder="Select Roof System"
            options={roofSystemOptions}
          />

          {/* Square Feet */}
          <InputFields
            label="Square Feet"
            fieldName="squareFeet"
            control={create.control}
            placeholder="Add Square Feet"
            error={create.formState.errors.squareFeet}
            rules={{
              required: "Square feet is required",
              validate: (value) =>
                Number(value) > 0 ||
                "Enter a valid square footage",
            }}
          />

          {/* Install Year */}
          <SelectFields
            label="Install Year"
            fieldName="installYear"
            control={create.control}
            placeholder="Select Year"
            options={installYearOptions}
          />

          {/* Condition */}
          <SelectFields
            label="Condition"
            fieldName="condition"
            control={create.control}
            placeholder="Select Condition"
            options={conditionOptions}
          />

        </div>

        <ButtonContainer>
          <ActionButton
            label="Cancel"
            variant="secondary"
            onClick={onCancel}
          />

          <ActionButton
            label={
              initialSection
                ? "Save Changes"
                : "Create Roof Section"
            }
            type="submit"
          />
        </ButtonContainer>
      </form>
    </div>
  );
}
 